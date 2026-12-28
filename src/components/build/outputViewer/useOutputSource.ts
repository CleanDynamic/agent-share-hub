// useOutputSource: an output's signed address, its words and its waveform, each read once for as long as the address is good (VW-03).

import { useQuery } from "@tanstack/react-query";

import { SIGNED_URL_CACHE_MS } from "@/components/gallery/cardMedia";
import type { MediaRef } from "@/lib/build/media";
import { readOutputWords, readWave, signOutput } from "@/lib/build/outputSource";

const keep = { staleTime: SIGNED_URL_CACHE_MS, gcTime: SIGNED_URL_CACHE_MS, retry: false, refetchOnWindowFocus: false } as const;

export const useSignedOutput = (source: MediaRef | null) => useQuery({ queryKey: ["output", "address", source?.path], queryFn: () => signOutput(source as MediaRef), enabled: source !== null, ...keep });

export const wordsQuery = (source: MediaRef | null) => ({ queryKey: ["output", "words", source?.path] as const, queryFn: () => readOutputWords(source as MediaRef), ...keep });
export const useOutputWords = (source: MediaRef | null) => useQuery({ ...wordsQuery(source), enabled: source !== null });

export const useWave = (source: MediaRef | null) => useQuery({ queryKey: ["output", "wave", source?.path], queryFn: () => readWave(source as MediaRef), enabled: source !== null, ...keep });
