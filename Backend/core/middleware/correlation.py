import uuid
from threading import local

_thread_locals = local()

def get_current_request_id():
    return getattr(_thread_locals, 'request_id', None)

class RequestIDMiddleware:
    """
    Menyisipkan X-Request-ID header pada setiap request dan response.
    Berguna untuk tracing log lintas service.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # 1. Cek apakah client mengirim ID (bagus untuk tracing dari Frontend)
        request_id = request.headers.get('X-Request-ID', str(uuid.uuid4()))
        
        # 2. Simpan di thread local storage (agar bisa dipanggil di Model/Signal)
        _thread_locals.request_id = request_id
        request.request_id = request_id

        response = self.get_response(request)

        # 3. Kembalikan ID ke client via Header
        response['X-Request-ID'] = request_id
        return response