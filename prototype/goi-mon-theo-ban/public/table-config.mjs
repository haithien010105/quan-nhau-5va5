// The restaurant currently has tables numbered consecutively from 1 to 20.
export const TABLE_COUNT = 20;
export const isTableNumber = value => Number.isInteger(value) && value >= 1 && value <= TABLE_COUNT;
