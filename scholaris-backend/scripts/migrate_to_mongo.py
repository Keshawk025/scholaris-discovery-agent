import json
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

def migrate():
    mongo_uri = os.getenv("MONGO_URI")
    if not mongo_uri:
        print("❌ Error: MONGO_URI not found in environment variables.")
        return

    db_path = "db.json"
    if not os.path.exists(db_path):
        print(f"❌ Error: {db_path} not found.")
        return

    try:
        print(f"Loading data from {db_path}...")
        with open(db_path, "r") as f:
            data = json.load(f)

        sessions = data.get("sessions", [])
        archives = data.get("archives", [])

        print(f"Connecting to MongoDB...")
        client = MongoClient(mongo_uri)
        db = client.get_database("synapseAI")
        sessions_col = db.get_collection("sessions")
        archives_col = db.get_collection("archives")

        if sessions:
            print(f"Uploading {len(sessions)} sessions...")
            sessions_col.insert_many(sessions)
        
        if archives:
            print(f"Uploading {len(archives)} archives...")
            archives_col.insert_many(archives)

        print("Migration Complete! Your SynapseAI data is now in the cloud.")

    except Exception as e:
        print(f"Migration Failed: {e}")

if __name__ == "__main__":
    migrate()
