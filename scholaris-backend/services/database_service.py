import json
from datetime import datetime
import os
import asyncio
import aiofiles
import certifi

class DatabaseService:
    def __init__(self, db_path="db.json"):
        self.db_path = db_path
        self.mongo_uri = os.getenv("MONGO_URI")
        self.use_mongo = False
        
        if self.mongo_uri and "mongodb" in self.mongo_uri:
            try:
                # Dynamic import to prevent crash if not installed locally
                from pymongo import MongoClient
                # Use certifi for SSL certificates (standard fix for Windows SSL issues)
                ca = certifi.where()
                self.client = MongoClient(self.mongo_uri, serverSelectionTimeoutMS=2000, tlsCAFile=ca, tlsAllowInvalidCertificates=True)
                # Test connection quickly
                self.client.admin.command('ping')
                self.mongo_db = self.client.get_database("synapseAI")
                self.sessions_col = self.mongo_db.get_collection("sessions")
                self.archives_col = self.mongo_db.get_collection("archives")
                self.use_mongo = True
                print("📡 Database: Unified Cloud Bridge SECURED (MongoDB Atlas)")
            except Exception as e:
                print(f"Database: Cloud Bridge OFFLINE. Falling back to local vault. (Note: {e})")
                self.use_mongo = False

        if not self.use_mongo:
            self.db = {"sessions": [], "archives": []}
            self._load_db()

    def _load_db(self):
        """Initial load of the database into memory."""
        if not os.path.exists(self.db_path):
            self._sync_write_db(self.db)
        else:
            try:
                with open(self.db_path, 'r') as f:
                    self.db = json.load(f)
            except Exception as e:
                print(f"Error loading database: {e}")
                self.db = {"sessions": [], "archives": []}

    def _sync_write_db(self, data):
        """Synchronous write for initialization."""
        with open(self.db_path, 'w') as f:
            json.dump(data, f, indent=4)

    async def _async_write_db(self):
        """Asynchronous write to disk to prevent blocking the main thread."""
        try:
            async with aiofiles.open(self.db_path, mode='w') as f:
                await f.write(json.dumps(self.db, indent=4))
        except Exception as e:
            print(f"Async write error: {e}")

    def _read_db(self):
        """Read from in-memory cache."""
        return self.db

    def _trigger_save(self):
        """Schedule an async save to disk."""
        try:
            # We use ensure_future to save in background without blocking the request
            asyncio.create_task(self._async_write_db())
        except Exception:
            # Fallback for non-async contexts if necessary
            self._sync_write_db(self.db)

    def save_session(self, topic, papers, ideas, client_id=None):
        new_session = {
            "topic": topic,
            "papers": papers,
            "ideas": ideas,
            "timestamp": datetime.now().isoformat(),
            "client_id": client_id
        }
        
        if self.use_mongo:
            # We use the current count as the ID to maintain frontend compatibility
            session_id = self.sessions_col.count_documents({})
            new_session["id"] = session_id
            self.sessions_col.insert_one(new_session.copy())
            self.archives_col.insert_one(new_session.copy())
            return session_id
        else:
            if "sessions" not in self.db: self.db["sessions"] = []
            if "archives" not in self.db: self.db["archives"] = []
            
            session_id = len(self.db["sessions"])
            new_session["id"] = session_id
            self.db["sessions"].append(new_session)
            self.db["archives"].append(new_session)
            self._trigger_save()
            return session_id

    def get_history(self, client_id=None):
        if self.use_mongo:
            query = {"client_id": client_id} if client_id else {}
            cursor = self.sessions_col.find(query, {"id": 1, "topic": 1, "_id": 0})
            return list(cursor)
        
        sessions = self.db.get("sessions", [])
        if client_id:
            sessions = [s for s in sessions if s.get("client_id") == client_id]
        return [{"id": s["id"], "topic": s["topic"]} for s in sessions]

    def get_archives(self):
        if self.use_mongo:
            cursor = self.archives_col.find({}, {"_id": 0})
            return list(cursor)
        return self.db.get("archives", [])

    def get_session(self, index, client_id=None):
        if self.use_mongo:
            query = {"id": int(index)}
            if client_id: query["client_id"] = client_id
            return self.sessions_col.find_one(query, {"_id": 0})
        try:
            session = self.db["sessions"][int(index)]
            if client_id and session.get("client_id") != client_id:
                return None
            return session
        except:
            return None

    def get_all_papers(self):
        if self.use_mongo:
            all_p = []
            for s in self.sessions_col.find({}, {"papers": 1, "_id": 0}):
                all_p.extend(s.get("papers", []))
            return all_p
        
        all_p = []
        for s in self.db.get("sessions", []):
            all_p.extend(s.get("papers", []))
        return all_p

    def get_all_ideas(self):
        if self.use_mongo:
            all_i = []
            for s in self.sessions_col.find({}, {"ideas": 1, "_id": 0}):
                all_i.extend(s.get("ideas", []))
            return all_i
            
        all_i = []
        for s in self.db.get("sessions", []):
            all_i.extend(s.get("ideas", []))
        return all_i

    def clear_all(self):
        if self.use_mongo:
            self.sessions_col.delete_many({})
        else:
            self.db["sessions"] = []
            self._trigger_save()

    def clear_history(self, client_id=None):
        if self.use_mongo:
            query = {"client_id": client_id} if client_id else {}
            self.sessions_col.delete_many(query)
            self.archives_col.delete_many(query)
        else:
            if client_id:
                self.db["sessions"] = [s for s in self.db.get("sessions", []) if s.get("client_id") != client_id]
                self.db["archives"] = [s for s in self.db.get("archives", []) if s.get("client_id") != client_id]
            else:
                self.db["archives"] = []
                self.db["sessions"] = []
            self._trigger_save()

    def update_latest_metadata(self, metadata: dict, client_id=None):
        if self.use_mongo:
            query = {"client_id": client_id} if client_id else {}
            latest = self.sessions_col.find_one(query, sort=[("id", -1)])
            if latest:
                self.sessions_col.update_one({"id": latest["id"]}, {"$set": metadata})
                self.archives_col.update_one({"id": latest["id"]}, {"$set": metadata})
        else:
            sessions = self.db.get("sessions", [])
            if not sessions: return
            
            # Find the last session for this client
            target_idx = -1
            if client_id:
                for i in range(len(sessions) - 1, -1, -1):
                    if sessions[i].get("client_id") == client_id:
                        target_idx = i
                        break
            
            if target_idx != -1:
                self.db["sessions"][target_idx].update(metadata)
                
                # Also update in archives
                archives = self.db.get("archives", [])
                for i in range(len(archives) - 1, -1, -1):
                    if archives[i].get("id") == sessions[target_idx].get("id"):
                        self.db["archives"][i].update(metadata)
                        break
                self._trigger_save()
