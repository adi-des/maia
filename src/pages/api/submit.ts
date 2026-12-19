import { NextApiRequest, NextApiResponse } from 'next';
import { MongoClient } from 'mongodb';
import nodemailer from 'nodemailer';
import { allowRequest, clientIp, createRateLimiter } from '../../shared/rateLimit';
import { isEmail, isShortText, parseRecipeRequest } from '../../shared/validation';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

// Each submission is saved and emailed, so cap how often one visitor can send.
const perVisitorLimit = createRateLimiter('submit-visitor', 30, 60 * 60 * 1000);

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
    if (!(await allowRequest(res, perVisitorLimit, clientIp(req)))) return;

    const request = parseRecipeRequest(req.body);
    const { email, unixTimestamp, nzDate } = req.body ?? {};
    if (
      !request ||
      (email !== undefined && !isEmail(email)) ||
      !Number.isFinite(unixTimestamp) ||
      !isShortText(nzDate, 40)
    ) {
      return res.status(400).json({ success: false, error: 'Invalid request' });
    }

    const client = new MongoClient(process.env.MONGODB_URI as string, {
    });

    try {
      await client.connect();
      const db = client.db('maia');
      const collection = db.collection('submissions');

      let basicInfo: Payload = {
        selectedView: request.selectedView,
        email,
        unixTimestamp,
        nzDate
      } as Payload;

      if (request.selectedView === 'custom'){
        (basicInfo as CustomViewPayload).inputValue = request.inputValue;
      } else {
        const { number, ingredients, dietary, cookingTime, flavorProfile, otherRequirements } = request;
        basicInfo = {
          ...basicInfo,
          number,
          ingredients,
          dietary,
          cookingTime,
          flavorProfile,
          otherRequirements
        } as GuidedViewPayload;
      }

      await collection.insertOne(basicInfo);
      
      // sending email when there's a new submission
      const transporter = nodemailer.createTransport({
        service: 'Gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_PASS,
        },
      });

      const mailOptions = {
        from: process.env.GMAIL_USER,
        to: 'adi.kelsea@gmail.com',
        subject: 'New Maia submission',
        text: `Submitted at ${nzDate}`,
      };

      try {
        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent: %s', info.messageId); 
      } catch (error) {
        console.error('Error sending email:', error);
      }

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
