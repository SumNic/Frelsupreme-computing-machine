import { DOMAIN, Endpoints } from "@/shared/config/api.config"

const API_URL = DOMAIN + Endpoints.buckets

const requestHandler = async (req, res) => {
  try {
    const bodyData = req.body || {};
    console.log(bodyData, 'bodyData');

    // Преобразуем объект в x-www-form-urlencoded
    const formBody = new URLSearchParams();

    if (typeof bodyData === 'object' && bodyData !== null) {
      for (const [key, value] of Object.entries(bodyData)) {
        if (value === undefined || value === null) continue;

        // если объект — сериализуем в JSON
        if (typeof value === 'object') {
          formBody.append(key, JSON.stringify(value));
        } else {
          formBody.append(key, String(value));
        }
      }
    }

    const response = await fetch(API_URL, {
      method: req.method || 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(), // важно!
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Error fetching from backend: ${response.statusText}`, errorText);
      return res.status(response.status).json({
        error: 'Failed to fetch from backend',
        message: errorText || response.statusText
      });
    }

    const data = await response.json();
    console.log(data, 'data');
    
    res.status(200).json(data);

  } catch (error) {
    console.error('Internal Server Error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    res.status(500).json({ 
      error: 'Internal Server Error',
      message: errorMessage
    });
  }
};


export default requestHandler