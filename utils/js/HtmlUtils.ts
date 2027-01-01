/**
 * Strip HTML tags from a source text.
 */
export function stripTags(value: any): string {
    return !value ? value : String(value).replace(/<\/?[^>]+>/gi, '');
}
