<?php

namespace App\Support\Ai;

/**
 * Something that looks at a photo and writes a photo plan (docs/m2.5-ai-and-sign-in.md).
 *
 * The rest of the app knows only this contract. The adapters are `FakePhotoToPlanProvider` (no network,
 * no cost, for development and tests) and, later, one that asks Claude through the FastAPI service.
 */
interface PhotoToPlanProvider
{
    /**
     * @throws PhotoProviderException when the provider cannot give a plan
     */
    public function planFrom(PhotoInput $photo): PhotoPlanResult;
}
