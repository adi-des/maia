"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import * as amplitude from '@amplitude/analytics-browser';
import { ClipLoader } from 'react-spinners';
import { recipeToPlainText } from '../shared/recipeText';
import { isEmail, MAX_FIELD_LENGTH, MAX_REQUIREMENTS_LENGTH, type RecipeRequest } from '../shared/validation';

// The recipe comes from the AI model, and what a user types can steer it,
// so clean the HTML before putting it on the page. DOMPurify needs a browser:
// without one, show nothing rather than uncleaned HTML.
const renderRecipeHtml = (recipe: string): string => {
  if (!DOMPurify.isSupported) return '';
  // breaks: keep the recipe's own line breaks, which Markdown would otherwise join up
  const html = marked(recipe, { async: false, breaks: true }) as string;
  // Markdown needs no styling of its own, and a recipe shouldn't restyle the page
  return DOMPurify.sanitize(html, { FORBID_TAGS: ['style'], FORBID_ATTR: ['style', 'class'] });
};

export default function Home() {
  const [inputValue, setInputValue] = useState('');
  const [number, setNumber] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [dietary, setDietary] = useState('');
  const [cookingTime, setCookingTime] = useState('');
  const [flavorProfile, setFlavorProfile] = useState('');
  const [otherRequirements, setOtherRequirements] = useState('');
  // What the visitor last submitted. Kept apart from the boxes above, which are
  // cleared once a recipe arrives, so "Email more recipes" can still send it.
  const [recipeRequest, setRecipeRequest] = useState<RecipeRequest | null>(null);
  const [email, setEmail] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [selectedView, setSelectedView] = useState('custom'); // New State for view selection
  const [instantRecipe, setInstantRecipe] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedView === 'custom'){
      if (!inputValue.trim()) { // Checking if texts is entered before submitting
        alert("Please enter your recipe requirements to proceed.");
        return; // Do not show modal if input is empty
      }
      if (inputValue.length > MAX_REQUIREMENTS_LENGTH) {
        alert(`Please shorten your requirements to ${MAX_REQUIREMENTS_LENGTH} characters or fewer. You've entered ${inputValue.length}.`);
        return;
      }
    } else if (selectedView === 'guided'){
      const fields = [number, ingredients, dietary, cookingTime, flavorProfile, otherRequirements];
      if (!fields.some((field) => field.trim())){
        alert("Please fill out at least one field to proceed")
        return; // Do not show modal if input is empty
      }
      if (fields.some((field) => field.length > MAX_FIELD_LENGTH)) {
        alert(`Please shorten your answers to ${MAX_FIELD_LENGTH} characters or fewer each.`);
        return;
      }
    }
    setRecipeRequest(
      selectedView === 'custom'
        ? { selectedView: 'custom', inputValue }
        : { selectedView: 'guided', number, ingredients, dietary, cookingTime, flavorProfile, otherRequirements }
    );
    setShowModal(true);
    setInstantRecipe(''); // Clear previous instant recipe
  };

  // Empties the email and recipe boxes once a request has gone through
  const clearForm = () => {
    setEmail(''); // Set email back to empty string
    setInputValue(''); // Set searchTerm back to empty string
    setNumber(''); // Set Number back to empty
    setIngredients(''); // Set ingredients back to empty
    setDietary(''); // Set Dietary back to empty
    setCookingTime(''); // Set Cooking Time to empty
    setFlavorProfile(''); // Set Flavor profile to empty
    setOtherRequirements(''); // Set Other Requirements to empty
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
      if (!email) { // Checking if email is entered before submitting
        alert("Please enter your email so we can send through the recipe.");
        return;
    } 

    if (!isEmail(email)) {
        alert("Please enter a valid email address.");
        return;
    }

    try {
      const response = await fetch('/api/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...recipeRequest,
          email,
          unixTimestamp: Math.floor(Date.now() / 1000), // UNIX timestamp in seconds
          nzDate: new Date().toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland' }),
        }),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        setShowSuccessModal(true);
        clearForm();
      } else {
        alert('Failed to send your request. Please try again.');
      }
    } catch (error) {
      alert('An error occurred. Please try again.');
    }
  };
  
  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
  };

  const handleGenerateRecipe = async () => {
    setIsLoading(true);

    try {

      // Save payload to MongoDB
      await fetch('/api/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...recipeRequest,
          unixTimestamp: Math.floor(Date.now() / 1000),
          nzDate: new Date().toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland' }),
        }),
      });

      // Calling Open AI to generate recipe 
      const response = await fetch ('/api/generate-recipe-openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(recipeRequest),
      });

      const data = await response.json();
      if (data.success) {
        setInstantRecipe(data.recommendation);
        setShowModal(false); // closing current modal
        setShowRecipeModal(true); // open a new modal with the recipe
        clearForm();
      } else {
        alert ('Failed to generate recipe. Please try again.');
      }
    } catch (error) {
      alert('An error occurred. Please try again.');
    }
    setIsLoading(false);
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(recipeToPlainText(instantRecipe)).then(() => {
      alert('Recipe copied to clipboard!');
    }).catch(err => {
      alert('Failed to copy the recipe.');
    });
  };  

  const handleReopenEmailModal = () => {
    setInstantRecipe(''); // Clear the previous instant recipe
    setShowRecipeModal(false); // Close the recipe modal
    setShowModal(true); // Open the email modal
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
        Provide your recipe requirements below. You can use the Open view or the Prompted view. Give Maia a try!</p>
        {/* Segmented Controller */}
        <div className="flex space-x-4 mb-5">
          <button 
            className={`px-4 py-2 ${selectedView === 'custom' ? 'border-b-2 border-black' : 'text-gray-400'}`}
            onClick={() => setSelectedView('custom')}
          >
            Open
          </button>
          <button 
            className={`px-4 py-2 ${selectedView === 'guided' ? 'border-b-2 border-black' : 'text-gray-400'}`}
            onClick={() => setSelectedView('guided')}
          >
            Prompted
          </button>
        </div>
        {/* Conditional Rendering Based on Selected View */}
        {selectedView === 'custom' && (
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
        )}

        {selectedView === 'guided' && (
          <form onSubmit={handleSubmit} className="flex flex-col items-center mt-5 w-full md:w-1/2">
            {/* Add multiple input fields here for Guided view */}
            <input
              type="text"
              placeholder="Number of people"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <input
              type="text"
              placeholder="Max cooking & prep time"
              value={cookingTime}
              onChange={(e) => setCookingTime(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <input
              type="text"
              placeholder="Dietary requirements"
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <input
              type="text"
              placeholder="Available / preferred ingredients"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <input
              type="text"
              placeholder="Preferred flavor profile"
              value={flavorProfile}
              onChange={(e) => setFlavorProfile(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <input
              type="text"
              placeholder="Other requirements"
              value={otherRequirements}
              onChange={(e) => setOtherRequirements(e.target.value)}
              className="w-full p-3 mb-4 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            />
            <button type="submit" className="px-5 py-2 mt-6 w-1/2 md:w-1/4 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">
              Submit
            </button>
          </form>
        )}
        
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
            <hr className='m-5'></hr>
            <p> Or you can
            <button onClick={handleGenerateRecipe} className='m-2 ml-2 text-sky-600'>
              {isLoading ? (
                <>
                Please wait. Crafting your recipe... 
                <ClipLoader size={20} color='#60A5FA' />
                </>
                ) : 'get recipe now'}
            </button></p>
            {instantRecipe && <p className='mt-4 text-black'>{instantRecipe}</p>}
          </div>
        </div>
      )}

      {showRecipeModal && (
        <div className='fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-75'>
          <div className='p-5 bg-white rounded max-w-6xl max-h-full overflow-y-auto'>
            <h3 className='text-black'> Here is your recipe</h3>
            <div className='recipe text-black' dangerouslySetInnerHTML={{ __html: renderRecipeHtml(instantRecipe) }} />
            <div className='flex justify-between mt-4'>
              <button onClick={() => {
                setShowRecipeModal(false);
                amplitude.track('Close recipe');
                }} className='p-2 mt-2 bg-red-400 rounded text-white'>Close</button>
            <div className='flex space-x-2'>
            <button onClick={() => {
              handleCopyToClipboard();
              amplitude.track('Copy recipe');
            }} className="p-2 mt-2 ml-2 rounded text-sky-400">
            Copy recipe
            </button>
            <button onClick={() => {
              handleReopenEmailModal();
              amplitude.track('Email more recipes');
            }} className="p-2 mt-2 ml-2 bg-sky-400 rounded text-white right-0">
            Email more recipes
            </button>
          </div>
          </div>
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
