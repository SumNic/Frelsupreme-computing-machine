import { DOMAIN, Endpoints } from "@/shared/config/api.config"

const API_URL = DOMAIN + Endpoints.workers

const requestHandler = async (req, res) => {
  try {
      const bodyData = req.body || {}
      // Бэкенд GFPS ожидает JSON (token/u_hash в теле), иначе возвращает "unauthorized access"
      const bodyStr = typeof bodyData === 'object' && bodyData !== null
          ? JSON.stringify(bodyData)
          : typeof bodyData === 'string'
              ? bodyData
              : '{}'

        const method = req.method || 'POST';

        const headers = {
            'Content-Type': 'application/json',
        };

        const curl = `
            curl -X ${method} "${API_URL}" \\
            ${Object.entries(headers).map(([k, v]) => `  -H "${k}: ${v}" \\`).join('\n')}
            -d '${bodyStr}'
        `;

        console.log('CURL REQUEST:\n', curl);


      const response = await fetch(API_URL, {
          method: req.method || 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: bodyStr,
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