import sys
sys.path.append('c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend')
from app.main import app

for route in app.routes:
    # Print the route path, methods, and endpoint name/file
    methods = ", ".join(route.methods) if hasattr(route, "methods") else "None"
    print(f"Path: {route.path} | Methods: [{methods}] | Endpoint: {route.endpoint.__name__ if hasattr(route, 'endpoint') else 'None'}")
