/** The subscriber's printed ID (ID المتدرب): memberCode 37 → "RG-00037". */
export const memberId = (code: number) => `RG-${String(code).padStart(5, "0")}`;
