# Debugging Login Issues

## Quick Checks

1. **Backend Server Running?**
   - Check if backend is running on `http://localhost:3000`
   - Verify the API endpoint: `POST http://localhost:3000/api/v1/auth/login`

2. **Browser Console**
   - Open DevTools (F12)
   - Check Console tab for errors
   - Check Network tab for API requests

3. **Environment Variables**
   - Create `.env.development` file in `frontend/` folder:
     ```
     VITE_API_BASE_URL=http://localhost:3000
     ```

4. **Common Issues**

   - **Network Error**: Backend not running or wrong URL
   - **401 Unauthorized**: Wrong email/password
   - **CORS Error**: Backend not configured for CORS
   - **404 Not Found**: Wrong API endpoint path

## Testing Login

1. Check browser console - you should see:
   - "Attempting login for: your-email@example.com"
   - "Login successful, waiting for redirect..." (on success)
   - Error message (on failure)

2. Check Network tab:
   - Look for request to `/api/v1/auth/login`
   - Check response status code
   - Check response body for error messages

## Next Steps

If login still doesn't work:
1. Share the browser console errors
2. Share the Network tab response
3. Verify backend is running and accessible

