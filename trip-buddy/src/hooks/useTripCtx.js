import { createContext, useContext } from 'react';

/** { trip, tripId, members, me, reloadTrip, reloadMembers } — provided by TripLayout */
export const TripCtx = createContext(null);
export const useTripCtx = () => useContext(TripCtx);
