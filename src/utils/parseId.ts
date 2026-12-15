export const parseId = (value: unknown) => {
    const id = Number(value);
    if(!Number.isInteger(id) || id < 1 || id > 2147483647){
        return null;
    }
    return id;
};