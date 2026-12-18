import { NextApiRequest, NextApiResponse } from 'next';
import { MongoClient } from 'mongodb';
import { clientIp, createRateLimiter, sendTooManyRequests } from '../../shared/rateLimit';
import { isEmail } from '../../shared/validation';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

const perVisitorLimit = createRateLimiter(5, 60 * 60 * 1000);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const wait = perVisitorLimit(clientIp(req));
    if (wait) return sendTooManyRequests(res, wait);

    const { email } = req.body ?? {};
    if (!isEmail(email)) return res.status(400).json({ success: false, error: 'Invalid email' });

    const client = new MongoClient(process.env.MONGODB_URI as string);

    try {
      await client.connect();
      const db = client.db('maia');
      const collection = db.collection('signup_interest');

      await collection.insertOne({ email });

      res.status(200).json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Database connection error' });
    } finally {
      await client.close();
    }
  } else {
    res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
