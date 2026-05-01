import pymongo
import os
from dotenv import load_dotenv

load_dotenv()

uri = os.getenv("MONGO_URI")
print(f"Testing connection to: {uri.split('@')[1] if '@' in uri else 'Unknown'}")

try:
    client = pymongo.MongoClient(uri, serverSelectionTimeoutMS=5000)
    # The ismaster command is cheap and does not require auth.
    client.admin.command('ismaster')
    print("✅ MongoDB connection successful!")
except Exception as e:
    print(f"❌ Connection failed: {e}")
