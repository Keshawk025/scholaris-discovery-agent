'use client';
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Search, CheckCircle2, TrendingUp, Users, ExternalLink, Activity, Clock, X, Trash2, ArrowDownWideNarrow, CalendarDays, Quote, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import toast from 'react-hot-toast';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const SOURCE_COLORS: Record<string, string> = {
  'arxiv': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  'openalex': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  'semantic scholar': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  'peer-reviewed': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  'pubmed': 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  'ieee xplore': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

function getSourceStyle(source: string) {
  const key = (source || '').toLowerCase();
  for (const [k, v] of Object.entries(SOURCE_COLORS)) {
    if (key.includes(k)) return v;
  }
  return 'bg-white/5 text-gray-400 border-white/10';
}

const getSessionId = () => {
  if (typeof window === 'undefined') return '';
  let sid = localStorage.getItem('scholaris_session_id');
  if (!sid) {
    sid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    localStorage.setItem('scholaris_session_id', sid);
  }
  return sid;
};

export default function Dashboard() {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debounceRef = React.useRef<NodeJS.Timeout>();
  const [loading, setLoading] = useState(false);
  const [waitTime, setWaitTime] = useState(0);
  const [papers, setPapers] = useState<any[]>([]);
  const [accuracy, setAccuracy] = useState<any>(null);

  const [selectedPaper, setSelectedPaper] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [sortBy, setSortBy] = useState<'year' | 'citations'>('year');

  useEffect(() => {
    setAiSummary(null);
  }, [selectedPaper]);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const histRes = await axios.get(`${API_BASE}/history`, {
          headers: { 'x-session-id': getSessionId() }
        });
        const hist = histRes.data.history || [];
        const queries = hist.map((h: any) => h.topic).reverse();
        const uniqueQueries = Array.from(new Set(queries)).slice(0, 5) as string[];
        setRecentSearches(uniqueQueries);
      } catch (e) {}
    };
    fetchHistory();
  }, []);

  const sortedPapers = useMemo(() => {
    return [...papers].sort((a, b) => {
      if (sortBy === 'year') return (b.year || 0) - (a.year || 0);
      const aCit = typeof a.citations === 'number' ? a.citations : 0;
      const bCit = typeof b.citations === 'number' ? b.citations : 0;
      return bCit - aCit;
    });
  }, [papers, sortBy]);

  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await axios.get(`${API_BASE}/suggest?q=${encodeURIComponent(query)}`);
        setSuggestions(res.data.suggestions || []);
      } catch (e) {}
    }, 100);
  }, [query]);

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    papers.forEach(p => {
      const src = p.source || 'Unknown';
      counts[src] = (counts[src] || 0) + 1;
    });
    return counts;
  }, [papers]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;

    setLoading(true);
    setPapers([]);
    setAccuracy(null);
    setWaitTime(0);

    const timer = setInterval(() => {
      setWaitTime((prev) => prev + 1);
    }, 1000);

    try {
      const searchRes = await axios.post(`${API_BASE}/search`, { query }, {
        headers: { 'x-session-id': getSessionId() }
      });
      
      if (searchRes.data && searchRes.data.query && searchRes.data.query !== query) {
        setQuery(searchRes.data.query);
      }

      const jobId = searchRes.data.job_id;
      
      // Poll for status
      const pollTimer = setInterval(async () => {
        try {
          const statusRes = await axios.get(`${API_BASE}/status/${jobId}`);
          if (statusRes.data.status === "completed") {
            clearInterval(pollTimer);
            clearInterval(timer);
            
            // Fetch final history
            const histRes = await axios.get(`${API_BASE}/history`, {
              headers: { 'x-session-id': getSessionId() }
            });
            const hist = histRes.data.history || [];
            const queries = hist.map((h: any) => h.topic).reverse();
            setRecentSearches(Array.from(new Set(queries)).slice(0, 5) as string[]);
              
            if (hist.length > 0) {
              const resDetails = await axios.get(`${API_BASE}/history/${hist[hist.length - 1].id}`, {
                headers: { 'x-session-id': getSessionId() }
              });
              setPapers(resDetails.data.papers || []);
              setAccuracy(resDetails.data.accuracy || null);
            }
            setLoading(false);
          } else if (statusRes.data.status === "error") {
            clearInterval(pollTimer);
            clearInterval(timer);
            toast.error(statusRes.data.error || "Research failed: Semantic Scholar is rate limiting. Please try again in 1 minute.");
            setLoading(false);
          }
        } catch (e) {
          console.error("Error polling status", e);
          clearInterval(pollTimer);
          clearInterval(timer);
          toast.error("Research failed: Semantic Scholar is rate limiting. Please try again in 1 minute.");
          setLoading(false);
        }
      }, 2000);

    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Research failed: Semantic Scholar is rate limiting. Please try again in 1 minute.");
      clearInterval(timer);
      setLoading(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!selectedPaper) return;
    setSummaryLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/explain`, {
        title: selectedPaper.title,
        abstract: selectedPaper.abstract,
        topic: query || 'research topic'
      });
      setAiSummary(res.data);
    } catch (err) {
      console.error("Failed to generate summary", err);
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (!confirm('Clear all saved search history?')) return;
    try {
      await axios.post(`${API_BASE}/clear-history`, {}, {
        headers: { 'x-session-id': getSessionId() }
      });
      setPapers([]);
      setAccuracy(null);
      setRecentSearches([]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportPDF = () => {
    if (!papers || papers.length === 0) return;

    const doc = new jsPDF();
    
    // Add Title
    doc.setFontSize(18);
    doc.setTextColor(40, 40, 40);
    doc.text(`Scholaris Research Report: ${query || 'Recent Search'}`, 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} | Total Papers: ${papers.length}`, 14, 30);

    // Generate statistical summary
    const totalCitations = papers.reduce((sum, p) => sum + (parseInt(String(p.citations).replace(/,/g, '')) || 0), 0);
    const validYears = papers.map(p => parseInt(String(p.year))).filter(y => !isNaN(y));
    const oldestYear = validYears.length > 0 ? Math.min(...validYears) : 'N/A';
    const newestYear = validYears.length > 0 ? Math.max(...validYears) : 'N/A';
    
    // Get top 2 sources
    const sourcesCount: Record<string, number> = {};
    papers.forEach(p => sourcesCount[p.source || 'Unknown'] = (sourcesCount[p.source || 'Unknown'] || 0) + 1);
    const topSources = Object.entries(sourcesCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(s => s[0])
      .join(" and ");

    const summaryText = `Executive Summary: This dossier details ${papers.length} verified research papers discovered for the objective "${query || 'your query'}". The curated publications span from ${oldestYear} to ${newestYear}, amassing a collective total of ${totalCitations.toLocaleString()} citations. Primary data extraction was sourced securely from ${topSources}.`;

    // Summary Box
    doc.setFillColor(245, 247, 255);
    doc.rect(14, 35, 182, 20, 'F');
    doc.setFontSize(10);
    doc.setTextColor(30, 60, 130);
    const splitSummary = doc.splitTextToSize(summaryText, 175);
    doc.text(splitSummary, 18, 42);

    // Add Table
    const tableColumn = ["Title", "Authors", "Year", "Citations", "Source", "Summary"];
    const tableRows: any[] = [];

    papers.forEach(p => {
      const pData = [
        p.title,
        p.authors ? p.authors.join(', ') : 'N/A',
        p.year,
        p.citations,
        p.source,
        p.abstract || 'N/A'
      ];
      tableRows.push(pData);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 65,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 45 }, // Title
        1: { cellWidth: 35 }, // Authors
        2: { cellWidth: 10 }, // Year
        3: { cellWidth: 15 }, // Citations
        4: { cellWidth: 20 }, // Source
        5: { cellWidth: 60 }  // Summary (Abstract)
      },
      didDrawPage: function (data: any) {
        doc.setFontSize(9);
        doc.setTextColor(150);
        const pageSize = doc.internal.pageSize;
        const pageHeight = pageSize.height ? pageSize.height : pageSize.getHeight();
        
        // Brand Footer
        const footerText = "Made with love by FOURTH DIMENSION";
        doc.text(footerText, 14, pageHeight - 10);
        
        // Page number aligned to right
        const pageText = "Page " + (doc.internal as any).getNumberOfPages();
        const pageWidth = pageSize.width ? pageSize.width : pageSize.getWidth();
        const textWidth = doc.getTextWidth(pageText);
        doc.text(pageText, pageWidth - textWidth - 14, pageHeight - 10);
      }
    });

    doc.save(`scholaris_research_${query.replace(/\\s+/g, '_') || 'export'}.pdf`);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-gray-200 p-6 md:p-8 font-sans selection:bg-blue-500/30 relative overflow-hidden">
      
      {/* Ambient Glassmorphism Background */}
      <div className="fixed hidden md:block top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-900/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed hidden md:block bottom-[-20%] right-[-10%] w-[40%] h-[40%] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-[1600px] mx-auto space-y-8 relative z-10">

        {/* Header */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-black tracking-tight text-white">Scholaris</h1>
            <p className="text-gray-500 text-sm font-medium mt-1">A clean, focused research discovery engine.</p>
          </div>
          <button
            onClick={handleClearHistory}
            className="px-4 py-2 bg-white/5 border border-white/10 text-gray-400 hover:text-red-400 hover:border-red-500/30 rounded-xl text-xs font-bold transition-colors flex items-center gap-2"
          >
            <Trash2 size={14} /> Clear History
          </button>
        </header>

        {/* Search Bar */}
        <div className="relative">
          <form onSubmit={handleSearch} className="flex items-center gap-3 bg-[#111113] p-3 rounded-2xl border border-white/5 shadow-2xl focus-within:border-blue-500/50 focus-within:shadow-[0_0_30px_rgba(37,99,235,0.2)] transition-all duration-300">
            <div className="pl-3">
              <Search className="text-gray-500" size={20} />
            </div>
            <input
              type="text"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for research topics..."
              className="flex-1 outline-none text-lg bg-transparent text-white placeholder:text-gray-600 font-medium"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !query}
              className="px-4 md:px-6 py-2.5 md:py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(37,99,235,0.15)] whitespace-nowrap text-sm md:text-base"
            >
              {loading ? <><Activity className="animate-spin" size={16} /><span className="hidden md:inline"> Processing...</span></> : 'Discover'}
            </button>
          </form>

          {/* Autocomplete Dropdown */}
          {showSuggestions && (suggestions.length > 0 || (query.length < 2 && recentSearches.length > 0)) && (
            <div className="absolute top-full left-0 w-full mt-2 bg-[#1b1b1e] border border-white/10 rounded-xl overflow-hidden shadow-2xl z-50 py-2">
              {query.length < 2 && recentSearches.length > 0 && (
                <>
                  <div className="px-6 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Recent Searches</div>
                  {recentSearches.map((recent, idx) => (
                    <div 
                      key={`recent-${idx}`}
                      onClick={() => {
                        setQuery(recent);
                        setShowSuggestions(false);
                      }}
                      className="px-6 py-2.5 text-gray-300 hover:bg-white/5 cursor-pointer flex items-center transition-colors"
                    >
                      <Clock size={14} className="mr-3 opacity-50" />
                      {recent}
                    </div>
                  ))}
                </>
              )}
              {query.length >= 2 && suggestions.length > 0 && (
                <>
                  <div className="px-6 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">Suggestions</div>
                  {suggestions.map((sug, idx) => (
                    <div 
                      key={`sug-${idx}`}
                      onClick={() => {
                        setQuery(sug);
                        setShowSuggestions(false);
                      }}
                      className="px-6 py-2.5 text-gray-300 hover:bg-white/5 cursor-pointer flex items-center transition-colors"
                    >
                      <Search size={14} className="mr-3 opacity-50" />
                      {sug}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="space-y-6">

          {/* Loading State */}
          {loading && (
            <div className="bg-[#111113] p-10 rounded-2xl border border-blue-500/20 flex flex-col items-center justify-center text-center space-y-4">
              <Activity className="animate-spin text-blue-500" size={48} />
              <div>
                <p className="text-lg font-bold text-white mb-1">Synthesizing Research</p>
                <p className="text-gray-500 text-sm">Querying arXiv, Semantic Scholar, OpenAlex & more...</p>
                <div className="flex items-center justify-center gap-2 text-gray-400 font-mono text-sm bg-white/5 px-4 py-2 rounded-lg mt-4">
                  <Clock size={14} className="text-blue-500" /> Wait Time: {waitTime}s
                </div>
              </div>
            </div>
          )}

          {/* Stats Bar */}
          {!loading && accuracy && (
            <div className="bg-[#111113] p-6 rounded-2xl border border-white/5 space-y-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1 font-display">System Confidence</h3>
                  <p className="text-3xl font-display font-black text-white">{accuracy.total_score || 0}%</p>
                </div>
                <div className="md:text-right">
                  <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1 font-display">Total Results</h3>
                  <p className="text-3xl font-display font-black text-white">{papers.length}</p>
                </div>
              </div>
              {/* Confidence Bar */}
              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-700"
                  style={{ width: `${accuracy.total_score || 0}%` }}
                />
              </div>
              {/* Source Breakdown */}
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(sourceCounts).map(([src, count]) => (
                  <span key={src} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${getSourceStyle(src)}`}>
                    {src}: {count}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Sort Controls + Results */}
          {!loading && papers.length > 0 && (
            <>
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <p className="text-xs text-gray-500 font-medium">{papers.length} papers found</p>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <button
                    onClick={handleExportPDF}
                    className="px-4 py-1.5 mr-0 md:mr-2 flex-1 md:flex-none justify-center rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.4)] hover:bg-blue-500 hover:shadow-[0_0_20px_rgba(37,99,235,0.6)] border border-blue-400/50"
                  >
                    <Download size={12} /> Export PDF
                  </button>
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold mr-1">Sort:</span>
                  <button
                    onClick={() => setSortBy('year')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors border ${
                      sortBy === 'year' ? 'bg-blue-600/15 text-blue-400 border-blue-500/30' : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <CalendarDays size={12} /> Year
                  </button>
                  <button
                    onClick={() => setSortBy('citations')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors border ${
                      sortBy === 'citations' ? 'bg-blue-600/15 text-blue-400 border-blue-500/30' : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <Quote size={12} /> Citations
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {sortedPapers.map((paper, i) => (
                  <div
                    key={i}
                    onClick={() => setSelectedPaper(paper)}
                    className="bg-[#111113] p-6 rounded-2xl border border-white/5 hover:border-white/10 transition-all duration-300 cursor-pointer group hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(37,99,235,0.1)] relative overflow-hidden"
                  >
                    {/* Hover light effect */}
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-blue-500/0 to-blue-500/0 group-hover:from-blue-500/5 group-hover:via-transparent group-hover:to-transparent transition-all duration-500" />
                    <div className="flex items-center justify-between mb-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] uppercase tracking-widest font-bold border ${getSourceStyle(paper.source)}`}>
                        {paper.source || 'Standard'}
                      </span>
                      <span className="text-xs font-mono text-gray-500">{paper.year}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white mb-3 leading-snug group-hover:text-blue-400 transition-colors">{paper.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed mb-5 line-clamp-2">
                      {paper.abstract}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold uppercase tracking-widest text-gray-500 pt-4 border-t border-white/5">
                      {paper.citations !== "N/A" && (
                        <span className="flex items-center gap-1.5"><TrendingUp size={13} className="text-blue-500" /> Citations: {paper.citations}</span>
                      )}
                      <span className="flex items-center gap-1.5"><Users size={13} className="text-purple-500" /> Authors: {paper.authors?.length || 0}</span>
                      {paper.verified && <span className="flex items-center gap-1.5 text-emerald-500"><CheckCircle2 size={13} /> Verified</span>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Empty State */}
          {!loading && papers.length === 0 && !accuracy && (
            <div className="bg-[#111113] p-16 rounded-2xl border border-white/5 border-dashed flex flex-col items-center justify-center text-gray-500 h-[400px] relative overflow-hidden group">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                 <div className="w-32 h-32 rounded-full border border-blue-500/30 animate-ping absolute opacity-20"></div>
                 <div className="w-48 h-48 rounded-full border border-blue-500/20 animate-ping absolute opacity-10" style={{ animationDelay: '300ms' }}></div>
                 <div className="w-64 h-64 rounded-full border border-purple-500/10 animate-ping absolute opacity-5" style={{ animationDelay: '600ms' }}></div>
              </div>
              <Activity size={48} className="mb-4 text-blue-500/50 group-hover:text-blue-400 transition-colors relative z-10" />
              <p className="font-display font-medium text-lg relative z-10 text-gray-300">System Ready</p>
              <p className="text-sm mt-2 opacity-50 relative z-10">Awaiting query input for discovery scan...</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="pt-8 pb-4 text-center text-gray-500 text-sm font-bold tracking-widest uppercase opacity-70 hover:opacity-100 transition-opacity">
          Made with <span className="text-red-500 text-lg leading-none align-middle mx-1">❤</span> by FOURTH DIMENSION
        </footer>
      </div>

      {/* Modal Overlay */}
      {selectedPaper && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedPaper(null)}
        >
          <div
            className="bg-[#111113] border border-white/10 p-8 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-6">
              <div className="flex-1 pr-4 md:pr-8">
                <span className={`inline-block px-2.5 py-1 rounded-lg text-[10px] uppercase tracking-widest font-bold border mb-3 ${getSourceStyle(selectedPaper.source)}`}>
                  {selectedPaper.source || 'Standard'} • {selectedPaper.year}
                </span>
                <h2 className="text-xl md:text-2xl font-bold text-white leading-tight">{selectedPaper.title}</h2>
              </div>
              <button
                onClick={() => setSelectedPaper(null)}
                className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-colors flex-shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* AI Summary Section */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                  <Activity size={12} className="text-purple-500" /> AI Research Agent
                </h3>
                {!aiSummary && (
                  <button
                    onClick={handleGenerateSummary}
                    disabled={summaryLoading}
                    className="px-3 py-1.5 bg-purple-600/10 border border-purple-500/20 text-purple-400 hover:bg-purple-600/20 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {summaryLoading ? <Activity size={14} className="animate-spin" /> : null}
                    {summaryLoading ? 'Synthesizing...' : 'Generate AI Summary'}
                  </button>
                )}
              </div>

              {aiSummary && (
                <div className="bg-purple-500/5 border border-purple-500/20 p-5 rounded-xl space-y-4">
                  <div>
                    <h4 className="text-[10px] uppercase font-bold text-purple-400 mb-1">Critical Importance</h4>
                    <p className="text-gray-300 text-sm leading-relaxed">{aiSummary.importance || "N/A"}</p>
                  </div>
                  <div>
                    <h4 className="text-[10px] uppercase font-bold text-purple-400 mb-1">Trend Analysis</h4>
                    <p className="text-gray-300 text-sm leading-relaxed">{aiSummary.trending || "N/A"}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mb-6">
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3">Abstract</h3>
              <p className="text-gray-400 leading-relaxed text-sm whitespace-pre-wrap">{selectedPaper.abstract}</p>
            </div>

            <div>
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3">Authors</h3>
              <div className="flex flex-wrap gap-2">
                {selectedPaper.authors?.map((author: string, idx: number) => (
                  <span key={idx} className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs font-medium text-gray-300">
                    {author}
                  </span>
                ))}
                {(!selectedPaper.authors || selectedPaper.authors.length === 0) && (
                  <span className="text-gray-500 text-sm italic">No authors listed by registry</span>
                )}
              </div>
            </div>

            {selectedPaper.url && (
              <div className="mt-8 pt-6 border-t border-white/5 flex justify-end">
                <a href={selectedPaper.url} target="_blank" rel="noreferrer" className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl transition-colors flex items-center gap-2 shadow-lg shadow-blue-500/20">
                  Read Original <ExternalLink size={16} />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
