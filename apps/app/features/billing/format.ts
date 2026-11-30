export function formatBillingPrice(
  price?: { amount: string; currencyCode: string },
  showCurrency = false,
  quantity = 1,
) {
  if (!price || !Number.isSafeInteger(quantity) || quantity < 1)
    return undefined;
  try {
    const amount = Number(price.amount);
    if (!/^\d+$/.test(price.amount) || !Number.isSafeInteger(amount))
      return undefined;
    const base = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: price.currencyCode,
    });
    const digits = base.resolvedOptions().maximumFractionDigits ?? 2;
    const formatter = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: price.currencyCode,
      minimumFractionDigits: showCurrency || quantity > 1 ? digits : 0,
      maximumFractionDigits:
        digits + (quantity > 1 && amount < quantity ? 2 : 0),
    });
    const formatted = formatter.format(amount / 10 ** digits / quantity);
    return showCurrency ? `${formatted} ${price.currencyCode}` : formatted;
  } catch {
    return undefined;
  }
}
