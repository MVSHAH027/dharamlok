
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SUPPORTED_LANGUAGES, AppLanguage, Article, ArticleDetails } from './types';
import { getThursdays, formatDate } from './utils/dateUtils';
import { fetchArticlesForDate, generateArticleDetails, generateSpeech, decodeAudioBuffer, generateInfographic } from './services/geminiService';

const App: React.FC = () => {
  // Set Gujarati as default (code 'gu')
  const defaultLanguage = SUPPORTED_LANGUAGES.find(l => l.code === 'gu') || SUPPORTED_LANGUAGES[0];
  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage>(defaultLanguage);
  
  // Now fetching 15 Thursdays as requested
  const [thursdays, setThursdays] = useState<string[]>(getThursdays(15)); 
  const [thursdayOffset, setThursdayOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoadingArticles, setIsLoadingArticles] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [articleDetails, setArticleDetails] = useState<ArticleDetails | null>(null);
  const [isGeneratingDetails, setIsGeneratingDetails] = useState(false);
  const [isPlaying, setIsPlaying] = useState<'full' | 'points' | 'summary' | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    return () => {
      audioContextRef.current?.close();
    };
  }, []);

  const handleLoadMoreThursdays = () => {
    const newOffset = thursdayOffset + 15;
    setThursdayOffset(newOffset);
    const moreDates = getThursdays(15, newOffset);
    setThursdays(prev => [...prev, ...moreDates]);
  };

  const handleSelectDate = async (date: string) => {
    if (!date) return;
    setSelectedDate(date);
    setSelectedArticle(null);
    setArticleDetails(null);
    setIsLoadingArticles(true);
    try {
      // Pass selected language to ensure titles are translated in the list
      const data = await fetchArticlesForDate(date, selectedLanguage.name);
      setArticles(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingArticles(false);
    }
  };

  const handleLanguageChange = (langCode: string) => {
    const lang = SUPPORTED_LANGUAGES.find(l => l.code === langCode);
    if (lang) {
      setSelectedLanguage(lang);
      // If a date is already selected, re-fetch articles to translate titles
      if (selectedDate) {
        handleSelectDate(selectedDate);
      }
    }
  };

  const handleSelectArticle = async (article: Article) => {
    setSelectedArticle(article);
    setArticleDetails(null);
    setIsGeneratingDetails(true);
    
    setTimeout(() => {
      contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    try {
      const details = await generateArticleDetails(article, selectedLanguage.name);
      setArticleDetails(details);
      const imageUrl = await generateInfographic(details.infographicPrompt);
      setArticleDetails(prev => prev ? { ...prev, imageUrl } : null);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGeneratingDetails(false);
    }
  };

  const stopAudio = () => {
    if (currentSourceRef.current) {
      currentSourceRef.current.stop();
      currentSourceRef.current = null;
    }
    setIsPlaying(null);
  };

  const playText = async (type: 'full' | 'points' | 'summary') => {
    if (isPlaying) {
      stopAudio();
      if (isPlaying === type) return;
    }

    if (!articleDetails) return;

    let textToSpeak = '';
    switch (type) {
      case 'full':
        textToSpeak = articleDetails.fullText;
        break;
      case 'points':
        textToSpeak = `Important points: ${articleDetails.importantPoints.join('. ')}`;
        break;
      case 'summary':
        textToSpeak = `${articleDetails.summary}. Takeaways: ${articleDetails.lessons.join('. ')}`;
        break;
    }

    setIsPlaying(type);
    try {
      const audioData = await generateSpeech(textToSpeak);
      if (audioContextRef.current) {
        const buffer = await decodeAudioBuffer(audioData, audioContextRef.current);
        const source = audioContextRef.current.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContextRef.current.destination);
        source.onended = () => setIsPlaying(null);
        currentSourceRef.current = source;
        source.start(0);
      }
    } catch (error) {
      console.error("Audio playback error", error);
      setIsPlaying(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] selection:bg-orange-100 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 glass-effect border-b border-orange-100/50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center text-white font-bold text-xl serif-font shadow-lg shadow-orange-600/20">
              D
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-stone-900 serif-font">Dharmlok</h1>
              <p className="text-[10px] uppercase tracking-widest text-orange-600 font-bold leading-none">Gujarat Samachar</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        
        {/* Dropdown Selection Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Language Selection */}
          <div className="bg-white p-5 rounded-[2rem] shadow-sm border border-stone-100 transition-all hover:shadow-md">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2 px-1">Selected Language</label>
            <div className="relative">
              <select 
                value={selectedLanguage.code}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="w-full bg-stone-50 border-2 border-stone-100 rounded-2xl px-4 py-3 text-stone-800 font-bold appearance-none focus:outline-none focus:border-orange-200 transition-colors cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map(lang => (
                  <option key={lang.code} value={lang.code}>{lang.nativeName} ({lang.name})</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-stone-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
              </div>
            </div>
          </div>

          {/* Date Selection */}
          <div className="bg-white p-5 rounded-[2rem] shadow-sm border border-stone-100 transition-all hover:shadow-md">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2 px-1">Edition (Thursday Edition)</label>
            <div className="flex gap-2">
              <div className="relative flex-grow">
                <select 
                  value={selectedDate}
                  onChange={(e) => handleSelectDate(e.target.value)}
                  className="w-full bg-stone-50 border-2 border-stone-100 rounded-2xl px-4 py-3 text-stone-800 font-bold appearance-none focus:outline-none focus:border-orange-200 transition-colors cursor-pointer"
                >
                  <option value="" disabled>Select Thursday</option>
                  {thursdays.map(date => (
                    <option key={date} value={date}>{formatDate(date)}</option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-stone-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
              <button 
                onClick={handleLoadMoreThursdays}
                title="Load more dates"
                className="bg-stone-50 border-2 border-stone-100 rounded-2xl p-3 text-stone-400 hover:text-orange-600 hover:border-orange-200 transition-all active:scale-95 shadow-sm"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
              </button>
            </div>
          </div>
        </div>

        {/* Article Grid */}
        {selectedDate && (
          <section className="animate-fadeInUp pt-4">
            <div className="flex items-center justify-between mb-6 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-stone-500">
                Articles in {selectedLanguage.nativeName} • {new Date(selectedDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
              </h2>
            </div>
            {isLoadingArticles ? (
              <div className="flex flex-col items-center py-20 bg-white rounded-[2.5rem] border border-stone-100 shadow-sm">
                <div className="relative w-12 h-12">
                  <div className="absolute inset-0 border-4 border-orange-100 rounded-full"></div>
                  <div className="absolute inset-0 border-4 border-orange-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
                <p className="mt-6 text-stone-400 font-medium animate-pulse">Translating titles...</p>
              </div>
            ) : articles.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {articles.map((article) => (
                  <button
                    key={article.id}
                    onClick={() => handleSelectArticle(article)}
                    className={`group w-full text-left p-6 rounded-[2rem] border-2 transition-all duration-300 relative overflow-hidden ${
                      selectedArticle?.id === article.id
                        ? 'bg-stone-900 border-stone-900 shadow-xl scale-[1.01]'
                        : 'bg-white border-transparent shadow-sm hover:shadow-md hover:border-orange-100'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 pr-4">
                        <h3 className={`text-lg sm:text-xl font-bold serif-font leading-tight group-hover:text-orange-600 transition-colors ${
                          selectedArticle?.id === article.id ? 'text-white' : 'text-stone-900'
                        }`}>
                          {article.title}
                        </h3>
                        <p className={`text-sm mt-3 line-clamp-2 leading-relaxed ${
                          selectedArticle?.id === article.id ? 'text-stone-400' : 'text-stone-500'
                        }`}>
                          {article.snippet}
                        </p>
                      </div>
                      <div className={`mt-1 flex-shrink-0 transition-transform group-hover:translate-x-1 ${
                        selectedArticle?.id === article.id ? 'text-orange-500' : 'text-stone-200'
                      }`}>
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-stone-200">
                <p className="text-stone-400 italic">No articles found for this specific edition.</p>
              </div>
            )}
          </section>
        )}

        {/* Detailed Article Content */}
        <div ref={contentRef}>
          {selectedArticle && (
            <section className="bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-stone-100 animate-fadeInUp">
              {isGeneratingDetails ? (
                <div className="p-20 text-center space-y-6">
                  <div className="flex justify-center">
                    <div className="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center animate-bounce">
                      <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-2xl font-bold text-stone-900 serif-font">Synthesizing Content</h3>
                    <p className="text-stone-400 text-sm font-medium tracking-wide max-w-xs mx-auto">
                      Preparing full narration and visual reflections in {selectedLanguage.nativeName}...
                    </p>
                  </div>
                </div>
              ) : articleDetails && (
                <div className="flex flex-col">
                  {/* Hero Visual - Showing article name on image in selected language */}
                  <div className="relative w-full aspect-[4/5] sm:aspect-[16/9] bg-stone-100 overflow-hidden">
                    {articleDetails.imageUrl ? (
                      <img 
                        src={articleDetails.imageUrl} 
                        alt="Infographic" 
                        className="w-full h-full object-cover animate-fadeInUp" 
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-300">
                        <svg className="w-16 h-16 animate-pulse mb-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd"></path></svg>
                        <span className="text-xs font-bold uppercase tracking-widest">Generating Visual Reflection...</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/40 to-transparent flex items-end p-8 sm:p-12">
                      <div className="max-w-2xl">
                        <span className="bg-orange-600 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4 inline-block shadow-lg">Reflections</span>
                        {/* Title in selected language on the image */}
                        <h2 className="text-white text-3xl sm:text-5xl font-bold serif-font leading-[1.15]">
                          {selectedArticle.title}
                        </h2>
                      </div>
                    </div>
                  </div>

                  {/* Main Body */}
                  <div className="p-6 sm:p-12">
                    
                    {/* Audio Interaction Hub */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-12">
                      <button 
                        onClick={() => playText('full')}
                        className={`group flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold transition-all shadow-lg active:scale-95 ${
                          isPlaying === 'full' 
                            ? 'bg-red-500 text-white shadow-red-200' 
                            : 'bg-orange-600 text-white shadow-orange-100 hover:bg-orange-700'
                        }`}
                      >
                         <svg className={`w-5 h-5 ${isPlaying === 'full' ? 'animate-pulse' : ''}`} fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                        {isPlaying === 'full' ? 'Stop' : 'Listen Full Article'}
                      </button>

                      <button 
                        onClick={() => playText('points')}
                        className={`group flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold transition-all shadow-lg active:scale-95 ${
                          isPlaying === 'points' 
                            ? 'bg-red-500 text-white shadow-red-200' 
                            : 'bg-stone-900 text-white shadow-stone-100 hover:bg-stone-800'
                        }`}
                      >
                        <svg className={`w-5 h-5 ${isPlaying === 'points' ? 'animate-pulse' : ''}`} fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"></path></svg>
                        {isPlaying === 'points' ? 'Stop' : 'Important Points'}
                      </button>

                      <button 
                        onClick={() => playText('summary')}
                        className={`group flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold border-2 transition-all active:scale-95 ${
                          isPlaying === 'summary' 
                            ? 'bg-red-50 border-red-200 text-red-600' 
                            : 'bg-white border-stone-200 text-stone-700 hover:border-orange-300 hover:bg-orange-50'
                        }`}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                        {isPlaying === 'summary' ? 'Stop' : 'Summary Audio'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                      {/* Left: Important Points */}
                      <div className="lg:col-span-8 space-y-8">
                        <div>
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-6 flex items-center gap-2">
                            <span className="w-8 h-[1px] bg-orange-200"></span>
                            Important Points from Article
                          </h4>
                          <ul className="space-y-6">
                            {articleDetails.importantPoints.map((point, idx) => (
                              <li key={idx} className="flex gap-4 group">
                                <div className="flex-shrink-0 w-2 h-2 rounded-full bg-orange-600 mt-2 group-hover:scale-150 transition-transform"></div>
                                <div className="text-lg sm:text-xl serif-font text-stone-800 leading-relaxed">
                                  {point}
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Right: Summary & Lessons */}
                      <div className="lg:col-span-4 space-y-10">
                        <section className="bg-orange-50 p-8 rounded-[2.5rem] border border-orange-100/50">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-orange-700 mb-4">The Summary</h4>
                          <p className="text-stone-700 leading-relaxed font-medium italic">
                            "{articleDetails.summary}"
                          </p>
                        </section>

                        <section>
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-6 flex items-center gap-2">
                             Spiritual Lessons
                            <span className="flex-grow h-[1px] bg-orange-100"></span>
                          </h4>
                          <div className="space-y-6">
                            {articleDetails.lessons.map((lesson, idx) => (
                              <div key={idx} className="flex gap-4 group">
                                <span className="flex-shrink-0 w-8 h-8 rounded-2xl bg-stone-100 text-stone-600 flex items-center justify-center text-sm font-bold group-hover:bg-orange-600 group-hover:text-white transition-all duration-300 shadow-sm">
                                  {idx + 1}
                                </span>
                                <span className="text-stone-700 text-sm sm:text-base leading-snug pt-1">
                                  {lesson}
                                </span>
                              </div>
                            ))}
                          </div>
                        </section>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Navigation Tab Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-6 sm:pb-8 flex justify-center pointer-events-none">
        <div className="glass-effect border border-white/20 px-6 py-3 rounded-full shadow-2xl flex items-center gap-8 pointer-events-auto">
          <button 
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="p-2 text-stone-400 hover:text-orange-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
          </button>
          <button 
            onClick={() => {
               if (contentRef.current && selectedArticle) {
                 contentRef.current.scrollIntoView({ behavior: 'smooth' });
               } else {
                 window.scrollTo({ top: 0, behavior: 'smooth' });
               }
            }}
            className="w-12 h-12 bg-orange-600 rounded-full flex items-center justify-center text-white shadow-lg shadow-orange-600/30 active:scale-90 transition-transform"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4"></path></svg>
          </button>
          <button className="p-2 text-stone-400 hover:text-orange-600 transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path></svg>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default App;
