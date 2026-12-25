
import { supabase } from './supabase';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is missing from .env');
}

export async function apiFetch(
    path: string,
    options: RequestInit = {}
) {
    const { data: { session } } = await supabase.auth.getSession();

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
            ...(session?.access_token
                ? { Authorization: `Bearer ${session.access_token}` }
                : {}),
        },
    });

    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
        throw new Error(
            `Expected JSON from ${path}, but received ${contentType || 'unknown content type'}. Check your API URL.`
        );
    }

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || 'API request failed.');
    }

    return result;
}
