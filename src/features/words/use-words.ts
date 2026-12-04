import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { wordApi } from './word-api';
import { fetchSize, type Word, type WordCreationMethod } from './word-contract';

export const wordQueryKey = (userId: string) => ['words', userId] as const;

export function useWordDebounce(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useWords(userId: string, needsAll: boolean, creationMethods?: WordCreationMethod[]) {
  const key = wordQueryKey(userId);
  const pages = useInfiniteQuery({
    queryKey: [...key, 'pages', creationMethods],
    queryFn: ({ pageParam, signal }) => wordApi.list(pageParam, signal, creationMethods),
    initialPageParam: 1,
    getNextPageParam: (last, loaded) => {
      const loadedCount = loaded.reduce((count, page) => count + page.words.length, 0);
      return last.words.length === fetchSize && loadedCount < last.totalCount
        ? loaded.length + 1 : undefined;
    },
  });
  const loaded = useMemo(() => {
    const unique = new Map(pages.data?.pages.flatMap((page) => page.words).map((word) => [word.id, word]));
    return [...unique.values()];
  }, [pages.data]);
  const all = useQuery<Word[]>({
    queryKey: [...key, 'all', creationMethods],
    enabled: (query) => !!pages.hasNextPage && (needsAll || query.state.data !== undefined),
    queryFn: async ({ signal }) => {
      const result = new Map<string, Word>();
      let page = 1;
      let totalCount: number;
      do {
        const batch = await wordApi.list(page, signal, creationMethods);
        totalCount = batch.totalCount;
        for (const word of batch.words) result.set(word.id, word);
        if (batch.words.length < fetchSize) break;
        page++;
      } while ((page - 1) * fetchSize < totalCount);
      return [...result.values()];
    },
  });
  return {
    pages, all,
    words: (pages.hasNextPage ? all.data : undefined) ?? loaded,
    hasMore: !all.data && pages.hasNextPage,
  };
}
