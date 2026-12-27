import type { VehicleDetail } from '../render/quality';
import { createDraftParts } from './carDraft';
import type { CarModelParts } from './carModelParts';

export const createFlatbedParts = (detail: VehicleDetail): CarModelParts => createDraftParts('flatbed', detail);
