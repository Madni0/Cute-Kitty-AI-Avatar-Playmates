// GET/PUT /api/user/preferences — account-wide AI preferences + the configurable option lists + service status.
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getPreferences, savePreferences } from '@/services/personalization';
import { getOptionsPayload } from '@/services/personalization/options';
import { isAIConfigured, getAIConfig } from '@/services/ai';
import { isSTTConfigured, isTTSConfigured, getAllVoiceProfiles } from '@/services/voice';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse({
      preferences: await getPreferences(user.id),
      options: getOptionsPayload(),
      status: {
        chat: { configured: isAIConfigured(), provider: isAIConfigured() ? getAIConfig().provider : null },
        voice: {
          sttConfigured: isSTTConfigured(),
          ttsConfigured: getAllVoiceProfiles().some((p) => isTTSConfigured(p)),
        },
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`prefs:${user.id}`, 30, 60_000);
    return successResponse(await savePreferences(user.id, await readJson(request)), 'Preferences saved');
  } catch (err) {
    return handleApiError(err);
  }
}
