import Link from "next/link";
import React from "react";
import * as amplitude from '@amplitude/analytics-browser';

const SignUp = () => {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen py-2 bg-white">
        <nav className="flex justify-between w-full max-w-4xl p-4 text-gray-700">
          <Link href="/" className="font-medium">Home</Link>
          <Link href="/about" className="font-medium">About</Link>
          <Link href="/signup" className="font-medium">Sign up</Link>
        </nav>
        <main className="flex flex-col items-center justify-center flex-1 w-full px-20 text-center">
          <h1 className="text-6xl font-bold text-gray-900">Hold tight!</h1>
          <p className="mt-3 text-2xl text-gray-600">Membership to your personalized recipe recommendations is coming.</p>
{/*          <form className="flex flex-col items-center mt-5 w-full max-w-md">
            <input
              type="text"
              placeholder="Name"
              className="w-full p-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="email"
              placeholder="Email address"
              className="w-full p-3 mt-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button type="submit" className="px-5 py-2 mt-4 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">
              Register
            </button>
          </form>
    */}
        </main>
      </div>
    );
  }
  
  export default SignUp;
  