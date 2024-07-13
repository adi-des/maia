import { NextApiRequest, NextApiResponse } from 'next';
import { MongoClient } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const { selectedView, inputValue, number, ingredients, dietary, cookingTime, flavorProfile, otherRequirements, email, unixTimestamp, nzDate } = req.body;
    const client = new MongoClient(process.env.MONGODB_URI as string, {
    });

    try {
      await client.connect();
      const db = client.db('maia');
      const collection = db.collection('submissions');

      let basicInfo = {
        selectedView,
        email,
        unixTimestamp,
        nzDate
      };

      if (selectedView === 'custom'){
        basicInfo = { ...basicInfo, inputValue };  
      } else if (selectedView === 'guided'){
        basicInfo = {
          ...basicInfo,
          number,
          ingredients,
          cookingTime,
          flavorProfile,
          otherRequirements
        };
      }

      await collection.insertOne(basicInfo);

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
