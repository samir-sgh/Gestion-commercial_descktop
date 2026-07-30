#![allow(dead_code)]

use chrono::{Local, NaiveDate};

pub fn now() -> String {
    Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

pub fn today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

pub fn parse(date: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(date, "%Y-%m-%d").ok()
}

pub fn is_between(date: &str, start: &str, end: &str) -> bool {
    let d = parse(date);

    let s = parse(start);

    let e = parse(end);

    if d.is_none() || s.is_none() || e.is_none() {
        return false;
    }

    let d = d.unwrap();

    d >= s.unwrap() && d <= e.unwrap()
}
