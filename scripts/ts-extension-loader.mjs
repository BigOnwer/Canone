export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    const isExtensionlessRelative =
      error?.code === "ERR_MODULE_NOT_FOUND"
      && specifier.startsWith(".")
      && !/\.[a-z0-9]+$/i.test(specifier);

    if (isExtensionlessRelative) {
      return nextResolve(`${specifier}.ts`, context);
    }

    throw error;
  }
}
