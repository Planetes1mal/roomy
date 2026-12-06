import { useCallback, useSyncExternalStore } from 'react';
import { reduce, seed, type Action, type PopupState, type StateId } from './model';

const states = new Map<StateId, PopupState>();
const listeners = new Set<() => void>();
let last: StateId = 'ready';
const notify = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function read(from: StateId): PopupState {
    if (!states.has(from)) states.set(from, seed(from));
    return states.get(from)!;
}

export const openedFrom = (from: StateId) => { last = from; };

export function useShared(from: StateId | null): [PopupState, (action: Action) => void] {
    const key = from ?? last;
    const state = useSyncExternalStore(subscribe, () => read(key));
    const dispatch = useCallback((action: Action) => {
        states.set(key, reduce(read(key), action));
        notify();
    }, [key]);
    return [state, dispatch];
}
