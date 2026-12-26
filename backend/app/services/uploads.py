"""Checks an uploaded file, saves it and creates its Dataset record."""
import io
import logging
import os
import uuid
import zipfile

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.datasets.models import Dataset, DatasetStatus
from app.services.profiler import profile_dataset

logger = logging.getLogger(__name__)
ALLOWED_FORMATS = ("csv", "xlsx")


def save_dataset(db: Session, user_id: int, file: UploadFile) -> Dataset:
    # The user's file name is only a label. It is never used as a path.
    label = os.path.basename((file.filename or "").replace("\\", "/"))[-255:] or "dataset"
    file_format = label.rsplit(".", 1)[-1].lower() if "." in label else ""
    if file_format not in ALLOWED_FORMATS:
        raise HTTPException(status_code=400, detail="Only .csv and .xlsx files are allowed.")

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    contents = file.file.read(max_bytes + 1)
    if len(contents) > max_bytes:
        raise HTTPException(status_code=413, detail=f"The file is larger than {settings.MAX_UPLOAD_SIZE_MB} MB.")
    if file_format == "xlsx" and not zipfile.is_zipfile(io.BytesIO(contents)):
        raise HTTPException(status_code=400, detail="This is not a valid .xlsx file.")

    try:
        profile = profile_dataset(contents, f"dataset.{file_format}")
    except Exception:
        logger.exception("Could not profile an uploaded file")
        raise HTTPException(
            status_code=400,
            detail="Could not read this file. Check that it is a valid, non-empty table (CSV files must be UTF-8).",
        )

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    path = os.path.join(settings.UPLOAD_DIR, f"{uuid.uuid4().hex}.{file_format}")
    with open(path, "wb") as f:
        f.write(contents)

    dataset = Dataset(
        name=label,
        original_filename=label,
        file_path=path,
        file_format=file_format,
        file_size=len(contents),
        row_count=profile["row_count"],
        col_count=profile["col_count"],
        column_metadata=profile["columns"],
        profiling_summary=profile,
        status=DatasetStatus.COMPLETED,
        owner_id=user_id,
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)
    return dataset
