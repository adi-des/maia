import Head from "next/head";
import Link from "next/link";
import React, { useState } from "react";
import { SITE_NAME } from "../shared/site";
import * as amplitude from '@amplitude/analytics-browser';
import { setegid } from "process";

const SignUp = () => {
  const [email, setEmail] = useState('');
  const [emailSuccess, setEmailSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      alert("Please enter your email.");
      return;
    }

    const response = await fetch('/api/register-interest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    const data = await response.json();
    if (data.success) {
      setEmailSuccess(true);
    } else {
      alert('Failed to sign up. Please try again.');
    }
    setEmail('');
  };

    return (
      <div className="flex flex-col items-center justify-center min-h-screen py-2 bg-white">
        <Head>
          <title>{`Sign up · ${SITE_NAME}`}</title>
        </Head>
        <nav className="flex justify-between w-full max-w-4xl p-4 text-gray-700">
          <Link href="/" className="font-medium">Home</Link>
          <Link href="/about" className="font-medium">About</Link>
          <Link href="/signup" className="font-medium">Sign up</Link>
        </nav>
        <main className="flex flex-col items-center justify-center flex-1 px-20 text-center">
          <h1 className="text-6xl font-bold text-gray-900">Hold tight!</h1>
          <p className="mt-3 text-2xl text-gray-600">Monthly subscription to your personalized recipe recommendations is coming. Register your interest below.</p>
          <form onSubmit={handleSubmit} className="flex flex-col items-center mt-5 w-full md:w-1/2">
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
        />
        <button type="submit" className="px-5 py-2 mt-6 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">
          Register
        </button>
      </form>
      {emailSuccess && <p className="mt-5 text-green-500">Thank you for registering your interest! We will be in touch :) . </p>}
        </main>
      </div>
    );
  }
  
  export default SignUp;
  