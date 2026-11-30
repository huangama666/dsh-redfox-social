/** Chinese display labels for business data returned by RedFox. */
/** Displayable business fields. Transport and telemetry fields are omitted. */
export declare const resultCopy: ReadonlyMap<string, string>;
/** Labels for nested business objects and arrays. */
export declare const sectionCopy: Readonly<Record<string, string>>;
/** Common provider status values used in task responses. */
export declare const taskStatusCopy: Readonly<Record<string, string>>;
/** Headings for scalar results and groups of heat rankings. */
export declare const resultText: {
    readonly result: "结果内容";
    readonly address: "访问链接";
    readonly other: "结果条目";
    readonly yes: "是";
    readonly no: "否";
    readonly task: "查询任务";
    readonly group: {
        readonly ksList: "快手";
        readonly dyList: "抖音";
        readonly wbList: "微博";
        readonly bdList: "百度";
        readonly bzList: "B 站";
        readonly zhList: "知乎";
        readonly ttList: "今日头条";
    };
};
