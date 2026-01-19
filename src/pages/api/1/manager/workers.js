import { DOMAIN, Endpoints } from "@/shared/config/api.config"

const API_URL = DOMAIN + Endpoints.workers

const requestHandler = async (req, res) => {
  try {
      // Преобразуем body в URLSearchParams, если это объект
      let bodyData = req.body;
      if (typeof bodyData === 'object' && bodyData !== null && !(bodyData instanceof URLSearchParams)) {
          const formData = new URLSearchParams();
          Object.keys(bodyData).forEach(key => {
              if (bodyData[key] !== undefined && bodyData[key] !== null) {
                  formData.append(key, String(bodyData[key]));
              }
          });
          bodyData = formData.toString();
      } else if (bodyData instanceof URLSearchParams) {
          bodyData = bodyData.toString();
      } else if (typeof bodyData === 'string') {
          // Уже строка, оставляем как есть
      } else {
          bodyData = '';
      }

      const response = await fetch(API_URL, {
          method: req.method || 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyData,
      });

      if (!response.ok) {
          const errorText = await response.text();
          console.error(`Error fetching from backend: ${response.status} ${response.statusText}`, errorText);
          return res.status(response.status).json({ 
              error: 'Failed to fetch from backend',
              message: errorText || response.statusText
          });
      }

      const data = await response.json();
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