import sys
sys.path.append('c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend')
from app.main import app

def print_routes(routes, prefix=""):
    for route in routes:
        path = prefix + (getattr(route, "path", "") or "")
        
        # If it's a mounted app (like APIRouter included or sub-FastAPI app)
        if hasattr(route, "app") and hasattr(route.app, "routes"):
            print_routes(route.app.routes, path)
        elif hasattr(route, "routes"):
            print_routes(route.routes, path)
        else:
            methods = ", ".join(route.methods) if hasattr(route, "methods") else "None"
            endpoint_name = route.endpoint.__name__ if hasattr(route, 'endpoint') else 'None'
            module = route.endpoint.__module__ if hasattr(route, 'endpoint') else 'None'
            print(f"Path: {path} | Methods: [{methods}] | Endpoint: {module}.{endpoint_name}")

print_routes(app.routes)
