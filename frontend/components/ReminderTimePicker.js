import { useEffect, useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

const ROW_HEIGHT = 44;
const VISIBLE_ROWS = 3;
const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, "0"),
);
const PERIODS = ["AM", "PM"];

function WheelColumn({ label, values, selectedIndex, onChange, style }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      y: selectedIndex * ROW_HEIGHT,
      animated: false,
    });
  }, [selectedIndex]);

  function select(index) {
    onChange(Math.max(0, Math.min(values.length - 1, index)));
  }

  return (
    <View
      style={[styles.column, style]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: values[selectedIndex] }}
      accessibilityActions={[
        { name: "increment" },
        { name: "decrement" },
      ]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "increment") select(selectedIndex + 1);
        if (nativeEvent.actionName === "decrement") select(selectedIndex - 1);
      }}
    >
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: selectedIndex * ROW_HEIGHT }}
        contentContainerStyle={styles.columnContent}
        onMomentumScrollEnd={({ nativeEvent }) =>
          select(Math.round(nativeEvent.contentOffset.y / ROW_HEIGHT))
        }
      >
        {values.map((value, index) => (
          <View key={value} style={styles.item}>
            <Text
              style={[
                styles.itemText,
                index === selectedIndex && styles.selectedText,
              ]}
            >
              {value}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// Picks a time of day in five-minute steps. `value` and `onChange` use a
// 24-hour { hour, minute } object.
export default function ReminderTimePicker({ value, onChange, style }) {
  const hourIndex = (value.hour % 12 === 0 ? 12 : value.hour % 12) - 1;
  const minuteIndex = Math.min(
    MINUTES.length - 1,
    Math.round(value.minute / 5),
  );
  const periodIndex = value.hour < 12 ? 0 : 1;

  function update(nextHourIndex, nextMinuteIndex, nextPeriodIndex) {
    const hour12 = nextHourIndex + 1;
    const hour = (hour12 % 12) + (nextPeriodIndex === 1 ? 12 : 0);
    onChange({ hour, minute: nextMinuteIndex * 5 });
  }

  return (
    <View style={[styles.wheel, style]}>
      <View style={styles.selectedBand} pointerEvents="none" />
      <WheelColumn
        label="Hour"
        values={HOURS}
        selectedIndex={hourIndex}
        onChange={(index) => update(index, minuteIndex, periodIndex)}
      />
      <Text style={styles.separator}>:</Text>
      <WheelColumn
        label="Minute"
        values={MINUTES}
        selectedIndex={minuteIndex}
        onChange={(index) => update(hourIndex, index, periodIndex)}
      />
      <WheelColumn
        label="AM or PM"
        values={PERIODS}
        selectedIndex={periodIndex}
        onChange={(index) => update(hourIndex, minuteIndex, index)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: {
    height: WHEEL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 4,
    borderColor: "#F9D96F",
    backgroundColor: "#FFFCF5",
  },
  selectedBand: {
    position: "absolute",
    top: (WHEEL_HEIGHT - ROW_HEIGHT) / 2 - 4,
    left: 10,
    right: 10,
    height: ROW_HEIGHT,
    borderRadius: 14,
    backgroundColor: "#FFF1C2",
  },
  column: {
    flex: 1,
    height: WHEEL_HEIGHT - 8,
  },
  columnContent: {
    paddingVertical: (WHEEL_HEIGHT - 8 - ROW_HEIGHT) / 2,
  },
  item: {
    height: ROW_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: {
    color: "#B7AE9C",
    fontSize: 18,
    fontWeight: "600",
  },
  selectedText: {
    color: "#203B32",
    fontSize: 22,
    fontWeight: "900",
  },
  separator: {
    color: "#203B32",
    fontSize: 22,
    fontWeight: "900",
  },
});
