// Exact matches keep Java distinct from JavaScript and SQL distinct from SQLite.
export const options = ['All', 'Java', 'Kotlin', 'Python', 'SQL', 'TypeScript', 'JavaScript', 'React', 'Angular', 'Spring Security', 'Spring AI'];
export function matches(label, option) {
  return option === 'All' || label.split('·').some(token => token.trim() === option);
}
