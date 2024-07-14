import { NextApiRequest, NextApiResponse } from 'next';
import { MongoClient } from 'mongodb';

interface CustomViewPayload {
  selectedView: string;
  inputValue: string;
  email: string;
  unixTimestamp: number;
  nzDate: string
}

interface GuidedViewPayload {
  selectedView: string;
  number: string;
  ingredients: string;
  dietary: string;
  cookingTime: string;
  flavorProfile: string;
  otherRequirements: string;
  email: string;
  unixTimestamp: number;
  nzDate: string;
}

type Payload = CustomViewPayload | GuidedViewPayload;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const { selectedView, inputValue, number, ingredients, dietary, cookingTime, flavorProfile, otherRequirements, email, unixTimestamp, nzDate } = req.body;
    const client = new MongoClient(process.env.MONGODB_URI as string, {
    });

    try {
      await client.connect();
      const db = client.db('maia');
      const collection = db.collection('submissions');

      let basicInfo: Payload = {
        selectedView,
        email,
        unixTimestamp,
        nzDate
      } as Payload;

      if (selectedView === 'custom' && inputValue){
        (basicInfo as CustomViewPayload).inputValue = inputValue;  
      } else if (selectedView === 'guided'){
        basicInfo = {
          ...basicInfo,
          number,
          ingredients,
          cookingTime,
          flavorProfile,
          otherRequirements
        } as GuidedViewPayload;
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
