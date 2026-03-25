import { ApiParameter, AppConfig } from '../types';

export const buildUrl = (baseUrl: string, path: string, params: ApiParameter[], apiKey: string) => {
  // Construct URL
  const url = new URL(baseUrl + path);
  
  // Add ServiceKey manually to avoid double encoding issues sometimes present with URLSearchParams
  // However, modern browsers handle SearchParams well.
  // Important: The user provided key might be already decoded or encoded.
  // If the key contains special chars like '+' or '/', strictly usage depends on the API gateway.
  // Standard K-Data portal pattern: ServiceKey is the first param usually.
  
  url.searchParams.append('ServiceKey', apiKey);

  params.forEach(param => {
    // Ignore internal parameters starting with underscore (e.g., _excludeKeywords)
    if (param.value && !param.key.startsWith('_')) {
      url.searchParams.append(param.key, param.value);
    }
  });

  // Ensure JSON type is set if not already
  if (!params.some(p => p.key === 'type' || p.key === '_type')) {
    url.searchParams.append('type', 'json');
  }

  return url.toString();
};

export const fetchApiData = async (
  endpointPath: string,
  params: ApiParameter[],
  config: AppConfig
): Promise<any> => {
  
  // CORS Proxy logic (simple workaround if enabled)
  // Warning: Using public proxies in production is unsafe.
  const targetUrl = buildUrl(config.baseUrl, endpointPath, params, config.apiKey);
  
  let fetchUrl = targetUrl;
  
  // Note: Since this is a client-side only app, real CORS issues will occur with apis.data.go.kr
  // unless the browser has security disabled or a proxy is used.
  // We will assume direct connection first, but allow config for proxy.
  
  try {
    const response = await fetch(fetchUrl);
    
    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
    }

    const contentType = response.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") !== -1) {
      return await response.json();
    } else {
      // Sometimes they return XML even if JSON is requested, or text errors
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch (e) {
        // Return raw text if not JSON
        return { 
          error: "Response was not JSON. Might be XML or HTML error page.",
          raw: text 
        };
      }
    }
  } catch (error: any) {
    console.error("API Fetch Error:", error);
    throw new Error(error.message || "Unknown Network Error");
  }
};