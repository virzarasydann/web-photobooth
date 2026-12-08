import { SetMetadata } from '@nestjs/common';

export const IS_OPTIONAL_PUBLIC_KEY = 'isOptionalPublic';

// Endpoint bisa dibuka guest tanpa token, tetapi bila header Authorization dikirim,
// token wajib valid (invalid/expired tetap 401, tidak diam-diam jadi guest).
export const OptionalPublic = () => SetMetadata(IS_OPTIONAL_PUBLIC_KEY, true);
