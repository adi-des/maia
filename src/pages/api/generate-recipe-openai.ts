import { NextApiRequest, NextApiResponse } from 'next';
import OpenAI from 'openai';
import { clientIp, createRateLimiter, sendTooManyRequests } from '../../shared/rateLimit';
import { parseRecipeRequest } from '../../shared/validation';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Every call costs money, so cap it for each visitor and for everyone combined.
const HOUR = 60 * 60 * 1000;
const perVisitorLimit = createRateLimiter(10, HOUR);
const overallLimit = createRateLimiter(100, HOUR);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const wait = perVisitorLimit(clientIp(req));
    if (wait) return sendTooManyRequests(res, wait);

    const request = parseRecipeRequest(req.body);
    if (!request) return res.status(400).json({ success: false, error: 'Invalid request' });

    const overallWait = overallLimit('all');
    if (overallWait) return sendTooManyRequests(res, overallWait);

    try {
      let prompt = '';
      if (request.selectedView === 'custom') {
        prompt = `Act as a personal chef and nutritionist. Recommend tailored recipes that are super delicious, taking into account dietary preferences, nutritional needs, and any specific restrictions. Each recommendation includes the total time needed (preparation and cooking time), along with the nutritional value of the meal. Nutritional values are based on data from the USDA FoodData Central. Recipes should be simple to make and are suitable for home cooking and don't require any special tools, taking inspiration from chefs like Jamie Oliver, Nigella Lawson, and Thomas Straker. Each response should immediately start with the recipes instead of your acknowledgement and your response should only be related to food, recipes, and the shopping list (if the prompt is not related to these, then inform the user to try again). Generate two extraordinary recipes, followed by the compiled shopping list needed to make those recipes, with the following requirements: ${request.inputValue}`;
      } else {
        prompt = `Act as a personal chef and nutritionist. Recommend tailored recipes that are super delicious, taking into account dietary preferences, nutritional needs, and any specific restrictions. Each recommendation includes the total time needed (preparation and cooking time), along with the nutritional value of the meal. Nutritional values are based on data from the USDA FoodData Central. Recipes should be simple to make and are suitable for home cooking and don't require any special tools, taking inspiration from chefs like Jamie Oliver, Nigella Lawson, and Thomas Straker. Each response should immediately start with the recipes instead of your acknowledgement and your response should only be related to food, recipes, and the shopping list (if the prompt is not related to these, then inform the user to try again). Generate two extraordinary recipes, followed by the compiled shopping list needed to make those recipes, with the following requirements:
          Number of people: ${request.number},
          Ingredients: ${request.ingredients},
          Dietary requirements: ${request.dietary},
          Maximum cooking time: ${request.cookingTime},
          Flavor profile: ${request.flavorProfile},
          Other requirements: ${request.otherRequirements}`;
      }

      const response = await openai.chat.completions.create({
        messages: [{role: 'user', content: prompt}],
        model: 'gpt-5-mini',
      });

      const recommendation = response.choices?.[0]?.message?.content?.trim();
      
      if (recommendation){
      res.status(200).json({ success: true, recommendation });
    } else {
        throw new Error('No recommendation generated');
    }
    }
    catch (error) {
      res.status(500).json({ success: false, error: 'Error generating recommendation' });
    }
  } else {
    res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
