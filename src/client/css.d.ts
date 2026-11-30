declare module '*.css?inline' {
  const stylesheet: string
  export default stylesheet
}

declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}
