import type { Express, RequestHandler } from 'express';
import { buildDemoAirQuality, POPULAR_CITIES } from '../../src/shared/aqi.ts';
import { LIMITS } from '../../src/shared/constants.ts';
import {
  fetchLiveAirQuality,
  formatAqiFromRaw,
  reverseGeocode,
  searchCities,
} from '../aqiService.ts';
import { asyncHandler } from '../asyncHandler.ts';
import {
  parseCoordinates,
  sanitizePlainText,
  validateAqiQuery,
} from '../validation.ts';
export function registerAirRoutes(
  app: Express,
  standardLimiter: RequestHandler,
) {
  app.get(
    '/api/cities/search',
    standardLimiter,
    asyncHandler(async (req, res) => {
      const query = sanitizePlainText(req.query.q, LIMITS.MAX_CITY_QUERY_CHARS);
      if (!query) {
        res.json({ cities: POPULAR_CITIES });
        return;
      }

      const result = await searchCities(query);
      res.json(result);
    }),
  );

  app.get(
    '/api/cities/reverse',
    standardLimiter,
    asyncHandler(async (req, res) => {
      const parsed = parseCoordinates(req.query.lat, req.query.lon);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const city = await reverseGeocode(parsed.lat, parsed.lon);
      res.json({ city });
    }),
  );

  app.get(
    '/api/aqi',
    standardLimiter,
    asyncHandler(async (req, res) => {
      const validated = validateAqiQuery(req.query as Record<string, unknown>);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const { city, scale, demo } = validated;

      if (demo) {
        res.json(
          buildDemoAirQuality(
            city,
            scale,
            'Demo Mode is active. Values below are sample figures for exploring AirWise, not live station readings.',
          ),
        );
        return;
      }

      try {
        const entry = await fetchLiveAirQuality(city.latitude, city.longitude);
        res.json(formatAqiFromRaw(city, scale, entry));
      } catch (err) {
        console.error('/api/aqi upstream error:', err);
        res.status(503).json({
          error:
            'Live air quality data could not be reached right now. Please try again or switch to Demo Mode to view clearly labeled sample figures.',
          demoData: buildDemoAirQuality(
            city,
            scale,
            'Live air quality service is unreachable. Showing clearly labeled sample data.',
          ),
        });
      }
    }),
  );
}
