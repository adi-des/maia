"use client";

import React, { useState } from 'react';
import Link from 'next/link';

export default function Home() {
  const [inputValue, setInputValue] = useState('');
  const [email, setEmail] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue) { // Checking if texts is entered before submitting
      alert("Please enter your recipe requirements to proceed.");
      return; // Do not show modal if input is empty
    }
    setShowModal(true);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { // Checking if email is entered before submitting
      alert("Please enter your email so we can send through the recipe.");
      return;
    }

    // Generate the timestamps
    const unixTimestamp = Math.floor(Date.now() / 1000); // UNIX timestamp in seconds
    const nzDate = new Date().toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland' });

    const payload = {
      inputValue,
      email,
      unixTimestamp,
      nzDate
    };

    const response = await fetch('/api/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (data.success) {
      setShowModal(false);
      setShowSuccessModal(true);
    }
    // Reset the email and searchTerm states
    setEmail(''); // Set email back to empty string
    setInputValue(''); // Set searchTerm back to empty string
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen py-2 bg-white">
      <nav className="flex justify-between w-full max-w-4xl p-4">
        <Link href="/">Home</Link>
        <Link href="/about">About</Link>
        <Link href="/signup">Sign up</Link>
      </nav>
      <main className="flex flex-col items-center justify-center flex-1 px-20 text-center">
        <h1 className="text-6xl font-bold">Maia</h1>
        <p className="mt-5 mb-5 text-l">Maia brings the joy of cooking back to your kitchen with personalized meal plans tailored to your tastes and dietary needs. Discover a world of flavors with easy-to-follow recipes that fit your busy lifestyle, making healthy eating simple and exciting. 
        <br></br>
        <br></br>
        Try Maia and provide your recipe needs below.</p>
        <form onSubmit={handleSubmit} className="flex flex-col items-center mt-5 w-full md:w-1/2">
          <input
            type="text"
            placeholder="E.g. Vegetarian, 2 people, spicy"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
          />
          <button type="submit" className="px-5 py-2 mt-6 w-1/2 md:w-1/4 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">
            Submit
          </button>
        </form>
      </main>
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-75">
          <div className="p-5 bg-white rounded">
            <h3 className='text-black'>Enter your email to receive your tailored recipes</h3>
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="p-2 border border-gray-300 rounded text-black"
            />
            <button onClick={handleEmailSubmit} className="p-2 mt-2 bg-blue-400 rounded text-white">
              Confirm
            </button>
          </div>
        </div>
      )}
      {showSuccessModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-75">
          <div className="p-5 bg-white rounded">
            <h3 className='text-black'>Your request has been received!</h3>
            <p className='text-black'>We will email you within 48 hours with your tailored recipes.</p>
            <button onClick={handleCloseSuccessModal} className="p-2 mt-2 bg-blue-400 rounded text-white">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
