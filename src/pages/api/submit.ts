import { NextApiRequest, NextApiResponse } from 'next';
import { MongoClient } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const { inputValue, email, unixTimestamp, nzDate } = req.body;
    
    const client = new MongoClient(process.env.MONGODB_URI as string, {
    });

    try {
      await client.connect();
      const db = client.db('maia');
      const collection = db.collection('submissions');

      await collection.insertOne({ inputValue, email, unixTimestamp, nzDate });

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
