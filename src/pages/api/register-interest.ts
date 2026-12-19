import { NextApiRequest, NextApiResponse } from 'next';
import { getDb } from '../../shared/mongo';
import { allowRequest, clientIp, createRateLimiter } from '../../shared/rateLimit';
import { isEmail } from '../../shared/validation';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

const perVisitorLimit = createRateLimiter('signup-visitor', 5, 60 * 60 * 1000);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    if (!(await allowRequest(res, perVisitorLimit, clientIp(req)))) return;

    const { email } = req.body ?? {};
    if (!isEmail(email)) return res.status(400).json({ success: false, error: 'Invalid email' });

    try {
      const db = await getDb();
      const collection = db.collection('signup_interest');

      await collection.insertOne({ email });

      res.status(200).json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Database connection error' });
    }
  } else {
    res.status(405).json({ success: false, error: 'Method not allowed' });
  }
}
