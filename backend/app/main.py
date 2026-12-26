import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routers import data, agent, sessions
from app.auth.routers import router as auth_router
from app.core.config import settings
from app.core.setup_db import prepare_database

logging.basicConfig(level=logging.INFO)

prepare_database()

app = FastAPI(title="DataPilot AI API")


@app.middleware("http")
async def reject_huge_requests(request: Request, call_next):
    """Refuse an oversized upload before reading it (1 MB extra for the other form fields)."""
    size = request.headers.get("content-length", "")
    if size.isdigit() and int(size) > (settings.MAX_UPLOAD_SIZE_MB + 1) * 1024 * 1024:
        return JSONResponse(
            status_code=413,
            content={"detail": f"The file is larger than {settings.MAX_UPLOAD_SIZE_MB} MB."},
        )
    return await call_next(request)


origins = settings.cors_origin_list + [
    "https://datapilot-app.onrender.com"
]

# Added last so that it wraps the check above: error responses also need CORS headers
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(data.router)
app.include_router(sessions.router, prefix="/sessions")
app.include_router(agent.router)

@app.get("/")
def read_root():
    return {"status": "DataPilot API is running smoothly!"}
