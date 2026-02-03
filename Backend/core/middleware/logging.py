import time
import json
import logging

logger = logging.getLogger('audit_log')

class ProfessionalLogMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        # Field yang tidak boleh dicatat di log
        self.SENSITIVE_KEYS = {'password', 'refresh', 'access', 'token', 'secret'}

    def __call__(self, request):
        start_time = time.time()
        
        # Proses Request
        response = self.get_response(request)
        
        duration = time.time() - start_time
        self.log_request(request, response, duration)

        return response

    def log_request(self, request, response, duration):
        # Filter: Hanya log request yang mengubah data atau error, 
        # kecuali Anda ingin log traffic GET juga (bisa bikin log file penuh).
        if request.method in ['GET', 'HEAD', 'OPTIONS'] and response.status_code < 400:
            return

        try:
            user = request.user.username if request.user.is_authenticated else 'Anonymous'
            ip = self.get_client_ip(request)
            request_id = getattr(request, 'request_id', '-')
            
            # Bersihkan Body Request dari Password
            payload = self.get_sanitized_body(request)

            log_data = {
                "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
                "request_id": request_id,
                "user": user,
                "ip": ip,
                "method": request.method,
                "path": request.path,
                "status": response.status_code,
                "duration_ms": round(duration * 1000, 2), # Milisecond
                "payload": payload
            }
            
            # Tentukan Level Log
            if response.status_code >= 500:
                logger.error(json.dumps(log_data))
            elif response.status_code >= 400:
                logger.warning(json.dumps(log_data))
            else:
                logger.info(json.dumps(log_data))

        except Exception as e:
            logger.error(f"Logging Error: {e}")

    def get_sanitized_body(self, request):
        # Hati-hati membaca request.body, bisa menyebabkan error jika stream sudah consumed.
        # Biasanya Django REST Framework menyimpan data parsed di request.data
        if hasattr(request, 'data') and isinstance(request.data, dict):
            data = request.data.copy()
            for key in self.SENSITIVE_KEYS:
                if key in data:
                    data[key] = "***FILTERED***"
            return data
        return {}

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip