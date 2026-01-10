import React, { useState } from "react";
import { Header } from "../../components/layout/Header";
import { Button } from "../../components/ui/button";

interface WordStats {
  submitted: number;
  added: number;
  duplicates: number;
  totalWords: number;
}

const AddWords: React.FC = () => {
  const [words, setWords] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    stats?: WordStats;
    addedWords?: string[];
    duplicateWords?: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!words.trim()) {
      setError("Please enter at least one word");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const apiUrl = import.meta.env.VITE_SERVER_URL || "http://localhost:8000";
      const response = await fetch(`${apiUrl}/api/words`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ words }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to add words");
      }

      setResult(data);
      setWords(""); // Clear input on success
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50 dark:from-gray-900 dark:via-purple-900 dark:to-blue-900">
      <Header />
      
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-8">
          <h1 className="text-4xl font-bold text-center mb-2 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            Add New Words
          </h1>
          <p className="text-center text-gray-600 dark:text-gray-400 mb-8">
            Help expand our word collection! Enter words separated by commas.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="words"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Words (separated by commas)
              </label>
              <textarea
                id="words"
                value={words}
                onChange={(e) => setWords(e.target.value)}
                placeholder="e.g., apple, banana, cherry, dragon, wizard"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 resize-y min-h-[150px]"
                disabled={loading}
              />
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                💡 Tip: Words will be automatically converted to lowercase and checked for duplicates
              </p>
            </div>

            <Button
              type="submit"
              disabled={loading || !words.trim()}
              className="w-full py-6 text-lg font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg shadow-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Processing...
                </span>
              ) : (
                "Add Words"
              )}
            </Button>
          </form>

          {/* Error Message */}
          {error && (
            <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <div className="flex items-center">
                <span className="text-2xl mr-3">❌</span>
                <div>
                  <h3 className="font-semibold text-red-800 dark:text-red-300">Error</h3>
                  <p className="text-red-700 dark:text-red-400">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Success Result */}
          {result && result.success && (
            <div className="mt-6 space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                <div className="flex items-center mb-3">
                  <span className="text-2xl mr-3">✅</span>
                  <div>
                    <h3 className="font-semibold text-green-800 dark:text-green-300">Success!</h3>
                    <p className="text-green-700 dark:text-green-400">{result.message}</p>
                  </div>
                </div>

                {result.stats && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                    <div className="bg-white dark:bg-gray-700 p-3 rounded-lg text-center">
                      <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                        {result.stats.submitted}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Submitted</div>
                    </div>
                    <div className="bg-white dark:bg-gray-700 p-3 rounded-lg text-center">
                      <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                        {result.stats.added}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Added</div>
                    </div>
                    <div className="bg-white dark:bg-gray-700 p-3 rounded-lg text-center">
                      <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                        {result.stats.duplicates}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Duplicates</div>
                    </div>
                    <div className="bg-white dark:bg-gray-700 p-3 rounded-lg text-center">
                      <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                        {result.stats.totalWords}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Total Words</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Added Words */}
              {result.addedWords && result.addedWords.length > 0 && (
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <h4 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">
                    ✨ New Words Added ({result.addedWords.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {result.addedWords.map((word, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 rounded-full text-sm"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicate Words */}
              {result.duplicateWords && result.duplicateWords.length > 0 && (
                <div className="p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                  <h4 className="font-semibold text-orange-800 dark:text-orange-300 mb-2">
                    ⚠️ Duplicates Skipped ({result.duplicateWords.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {result.duplicateWords.map((word, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-orange-100 dark:bg-orange-800 text-orange-800 dark:text-orange-200 rounded-full text-sm line-through"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Info Section */}
          <div className="mt-8 p-6 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-gray-700 dark:to-gray-800 rounded-lg">
            <h3 className="font-semibold text-gray-800 dark:text-gray-200 mb-3 flex items-center">
              <span className="text-2xl mr-2">📝</span>
              Guidelines
            </h3>
            <ul className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Separate multiple words with commas</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Words are automatically converted to lowercase</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Duplicate words (existing or in your list) are automatically skipped</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Single words work best for drawing games</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">•</span>
                <span>Choose words that are fun and easy to draw!</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddWords;
