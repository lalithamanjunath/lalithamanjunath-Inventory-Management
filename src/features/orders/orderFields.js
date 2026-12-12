export const paymentMethods = {
  cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer',
  mobile_money: 'Mobile money', credit: 'Credit', other: 'Other',
};

export const paymentStatuses = { pending: 'Pending', partial: 'Partial', paid: 'Paid', refunded: 'Refunded' };

export function dateRangeParams(start, end) {
  return {
    ...(start && { startDate: `${start}T00:00:00.000Z` }),
    ...(end && { endDate: `${end}T23:59:59.999Z` }),
  };
}

export const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
