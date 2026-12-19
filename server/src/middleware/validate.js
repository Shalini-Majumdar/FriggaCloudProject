export function validate(schema, source = 'body') {
  return (req, res, next) => {
    req.validated ??= {};
    req.validated[source] = schema.parse(req[source]);
    next();
  };
}
