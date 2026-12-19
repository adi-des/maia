import Head from "next/head";
import Link from "next/link";
import React from "react";
import { SITE_NAME } from "../shared/site";
import * as amplitude from '@amplitude/analytics-browser';
import { link } from "fs";

const About = () => {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen py-2 bg-white">
        <Head>
          <title>{`About · ${SITE_NAME}`}</title>
        </Head>
        <nav className="flex justify-between w-full max-w-4xl p-4 text-gray-700">
          <Link href="/" className="font-medium">Home</Link>
          <Link href="/about" className="font-medium">About</Link>
          <Link href="/signup" className="font-medium">Sign up</Link>
        </nav> 
        <main className="flex flex-col items-center justify-center flex-1 px-20 text-center">
          <h1 className="text-6xl font-bold m-12 text-gray-900">Meet Maia</h1>
          <h2 className="mt-3 text-2xl text-gray-600">Craving a Kitchen Revolution?</h2>
          <p className="mt-3 text-l text-gray-600">Imagine a world where your kitchen dances to the rhythm of your busy life, not the other way around. You&apos;ve seen those mouth-watering dishes online, thoughtfully plated by culinary maestros with millions of followers. And you think, “Why can&apos;t my Tuesday dinner look like that?” Well, it can. And it doesn&apos;t require magic, just a pinch of Maia.</p>
          <br></br>
          <br></br>
          <h2 className="mt-3 text-2xl text-gray-600">Meet Maia: Your Mealtime Maverick</h2>
          <p className="mt-3 text-l text-gray-600">Forget what you know about meal planning. Maia is like having a foodie friend in your pocket, one who knows you&apos;re craving more variety and less time with the cutting board. With Maia, it&apos;s not just about eating; it&apos;s about discovering a world of flavors tailored to fit your life, your way.</p>
          <br></br>
          <br></br>
          {/* <h2 className="mt-3 text-2xl text-gray-600">Why Choose Maia? Because Your Taste Buds Deserve Adventure</h2>
          <p className="mt-3 text-l text-gray-600">Customized for Your Palate: Vegan, paleo, or can&apos;t live without cheese? Our meal plans are as unique as your Netflix recommendations.
Explore Without Limits: Dive into a melting pot of recipes. From the streets of Seoul to the cafes of Paris, your kitchen is your passport.
Simplicity Meets Nutrition: Get the lowdown on what&apos;s fueling you, without the jargon. It&apos;s like nutrition for dummies, but you&apos;re the genius picking the meals.
Flex Your Schedule: Last-minute date night? Swap, skip, or pause your meals. Maia moves with you, not against you.</p>
          <br></br>
    <br></br>*/}
          <h2 className="mt-3 text-2xl text-gray-600">A Taste of the Maia Life: Where Every Bite Tells a Story</h2>
          <p className="mt-3 text-l text-gray-600">Tired of scrolling through endless recipes, only to end up with the same old pasta? Maia waves goodbye to the guesswork and hello to a world where:

Choosing your weekly flavors is as exciting as scrolling through your favorite playlist.
Recipes come with simple steps and zero fancy equipment. If you&apos;ve got a pan, you&apos;re set.
Changing your mind is part of the adventure. Maia&apos;s as easygoing as your favorite brunch spot.</p>
          <br></br>
          <br></br>
          {/*<h2 className="mt-3 text-2xl text-gray-600">Imagine Your Week With Maia</h2>
          <p className="mt-3 text-l text-gray-600">It&apos;s a typical Thursday. Instead of defaulting to takeout, you&apos;re twirling your fork in a dish that&apos;s both simple and simply amazing. It&apos;s something new, something you, and it didn&apos;t take a culinary degree to whip up. Welcome to your new everyday, powered by Maia.</p>
          <br></br>
  <br></br>*/}
          <h2 className="mt-3 text-2xl text-gray-600">Ready for a Culinary Adventure?</h2>
          <p className="mt-3 text-l text-gray-600">Dive into the Maia experience today. Sign up, craft your custom meal plan for free, and start enjoying the journey to delicious, stress-free meals at home. Because with Maia, delicious is on the menu every day. Let&apos;s cook something amazing together.</p>
              <Link href="/" className="px-5 py-2 mt-12 w-1/2 md:w-1/4 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">         
                Try Maia
              </Link>
        </main>
      </div>
    );
  }
  
  export default About;