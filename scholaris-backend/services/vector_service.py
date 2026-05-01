from langchain_community.vectorstores import FAISS
from langchain_openai import OpenAIEmbeddings # Or a free alternative if preferred, but Groq doesn't serve embeddings yet
from langchain_community.embeddings import HuggingFaceEmbeddings
import os

class VectorService:
    def __init__(self):
        # Using HuggingFace for free, local embeddings
        self.embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        self.vector_store = None

    def index_papers(self, papers):
        """
        Indexes paper abstracts for semantic search.
        """
        texts = [f"{p.get('title')}: {p.get('abstract')}" for p in papers]
        metadatas = [{"title": p.get('title'), "url": p.get('url')} for p in papers]
        
        if self.vector_store is None:
            self.vector_store = FAISS.from_texts(texts, self.embeddings, metadatas=metadatas)
        else:
            self.vector_store.add_texts(texts, metadatas=metadatas)
        
        return "Indexed successfully"

    def search(self, query, k=3):
        if self.vector_store:
            return self.vector_store.similarity_search(query, k=k)
        return []
