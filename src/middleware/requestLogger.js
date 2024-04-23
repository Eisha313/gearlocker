const requestLogger = (req, res, next) => {
  const start = Date.now();
  const { method, originalUrl, ip } = req;
  
  // Log request
  console.log(`[${new Date().toISOString()}] --> ${method} ${originalUrl} from ${ip}`);
  
  // Capture response
  const originalSend = res.send;
  res.send = function(body) {
    const duration = Date.now() - start;
    const { statusCode } = res;
    
    const logLevel = statusCode >= 400 ? 'warn' : 'log';
    console[logLevel](
      `[${new Date().toISOString()}] <-- ${method} ${originalUrl} ${statusCode} ${duration}ms`
    );
    
    return originalSend.call(this, body);
  };
  
  next();
};

module.exports = requestLogger;
