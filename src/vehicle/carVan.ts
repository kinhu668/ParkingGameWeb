import type { VehicleDetail } from '../render/quality';
import { createDraftParts } from './carDraft';
import type { CarModelParts } from './carModelParts';

export const createVanParts = (detail: VehicleDetail): CarModelParts => createDraftParts('van', detail);
