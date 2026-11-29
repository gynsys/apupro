import { useState, useRef, useEffect, useCallback } from 'react';
import costbaseService, { normalizeCoveninCode } from '../services/costbaseService';

export const useCostbaseSearch = ({
  databaseId = 'master',
  onlyCoded = null,
  limit = 50,
  autoSearch = true,
  debounceMs = 300
} = {}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCovenin, setSearchCovenin] = useState('');
  const [searchDesc, setSearchDesc] = useState(true);
  const [searchInsumos, setSearchInsumos] = useState(false);
  
  const [results, setResults] = useState([]);
  const [totalResults, setTotalResults] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchSkip, setSearchSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  
  const searchTimeoutRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchResults = useCallback(async (currentSkip = 0, append = false) => {
    const currentRequestId = ++requestIdRef.current;
    try {
      setIsSearching(true);
      const cleanCovenin = normalizeCoveninCode(searchCovenin) || (searchCovenin ? searchCovenin.trim() : '');
      const response = await costbaseService.fetchItems(
        currentSkip,
        limit,
        searchQuery ? searchQuery.trim() : '',
        '', // chapter (obsoleto)
        databaseId,
        searchDesc,
        searchInsumos,
        cleanCovenin,
        onlyCoded
      );
      
      // Descartar respuestas si otra búsqueda más reciente ya fue disparada (evita race conditions)
      if (currentRequestId !== requestIdRef.current) {
        return;
      }

      const newItems = response.items || [];
      const total = response.total || 0;
      
      if (append) {
        setResults(prev => [...prev, ...newItems]);
      } else {
        setResults(newItems);
      }
      
      setTotalResults(total);
      setSearchSkip(currentSkip + limit);
      setHasMore(newItems.length === limit && (currentSkip + limit) < total);
    } catch (error) {
      if (currentRequestId === requestIdRef.current) {
        console.error('Error fetching Cost360 items:', error);
        throw error;
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setIsSearching(false);
      }
    }
  }, [searchQuery, searchDesc, searchInsumos, searchCovenin, databaseId, onlyCoded, limit]);

  useEffect(() => {
    if (autoSearch) {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      const isInitialOrEmpty = !searchQuery && !searchCovenin;
      if (isInitialOrEmpty) {
        fetchResults(0, false).catch(e => console.error(e));
      } else {
        searchTimeoutRef.current = setTimeout(() => {
          fetchResults(0, false).catch(e => console.error(e));
        }, debounceMs);
      }
    }
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [fetchResults, autoSearch, debounceMs, searchQuery, searchCovenin]);

  const loadMore = () => {
    if (!isSearching && hasMore) {
      fetchResults(searchSkip, true).catch(e => console.error(e));
    }
  };

  const forceSearch = () => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    return fetchResults(0, false).catch(e => console.error(e));
  };

  return {
    searchQuery, setSearchQuery,
    searchCovenin, setSearchCovenin,
    searchDesc, setSearchDesc,
    searchInsumos, setSearchInsumos,
    results, setResults,
    totalResults,
    isSearching,
    hasMore,
    loadMore,
    forceSearch
  };
};

export const useCost360Search = useCostbaseSearch;
export default useCostbaseSearch;
