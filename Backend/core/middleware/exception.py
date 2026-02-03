import logging
import traceback
from django.http import JsonResponse
from rest_framework.views import exception_handler
from django.core.exceptions import PermissionDenied
from django.http import Http404

logger = logging.getLogger('django')

class GlobalExceptionMiddleware:
    """
    Menangkap semua unhandled exception dan mengubahnya menjadi format JSON standar.
    Format:
    {
        "status": "error",
        "code": 500,
        "message": "Internal Server Error",
        "request_id": "..."
    }
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_exception(self, request, exception):
        # Ambil Request ID dari middleware sebelumnya
        request_id = getattr(request, 'request_id', 'unknown')

        # Log Full Traceback dengan Request ID
        logger.error(f"Unhandled Exception [ID: {request_id}]: {str(exception)}")
        logger.error(traceback.format_exc())

        if isinstance(exception, Http404):
            return self._json_response(404, "Resource not found", request_id)
        
        if isinstance(exception, PermissionDenied):
            return self._json_response(403, "Permission denied", request_id)

        # Default 500 Error
        # Di production, message bisa diganti "An internal error occurred" agar tidak leak info
        return self._json_response(500, str(exception), request_id)

    def _json_response(self, status_code, message, request_id):
        return JsonResponse({
            "status": "error",
            "code": status_code,
            "message": message,
            "request_id": request_id
        }, status=status_code)